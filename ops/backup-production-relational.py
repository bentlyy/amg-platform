"""Python 3 / Windows. Ejecutar después del backup SQLite (crea la carpeta privada)."""
import os
import pathlib
import subprocess
import tempfile
import time
import uuid


def docker(*args, **kwargs):
    return subprocess.run(['docker', *args], check=True, **kwargs)


base = pathlib.Path(os.environ['LOCALAPPDATA']) / 'AMG-Private'
if not base.is_dir():
    raise SystemExit('Ejecutar primero backup-production-sqlite.ps1')
dest = pathlib.Path(tempfile.mkdtemp(prefix='relational-', dir=base))
for src in ('vitaria-db', 'taller-mecanico-db-1', 'agrobot-demo-mysql'):
    pg = src != 'agrobot-demo-mysql'
    image = docker('inspect', '-f', '{{.Image}}', src, capture_output=True, text=True).stdout.strip()
    dump = dest / (src + ('.pgdump' if pg else '.sql'))
    cmd = ('exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' if pg else
           'export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"; exec mariadb-dump -u root --single-transaction --quick --routines --events --triggers --hex-blob "$MARIADB_DATABASE"')
    with dump.open('xb') as out:
        docker('exec', src, 'sh', '-ec', cmd, stdout=out)
    tmp = 'amg-restore-' + uuid.uuid4().hex
    mount = '/var/lib/postgresql/data' if pg else '/var/lib/mysql'
    args = ['-e', 'POSTGRES_HOST_AUTH_METHOD=trust'] if pg else ['-e', 'MARIADB_ALLOW_EMPTY_ROOT_PASSWORD=1','-e','MARIADB_DATABASE=restored']
    docker('run','-d','--name',tmp,'--network','none','--tmpfs',mount,*args,image, stdout=subprocess.DEVNULL)
    try:
        ready = ['pg_isready','-U','postgres'] if pg else ['mariadb','-uroot','restored','-Ne','SELECT 1']
        for _ in range(90):
            # Durante initdb puede haber un servidor temporal; esperar al definitivo (PID 1).
            marker = 'postgres' if pg else 'mariadbd'
            r = subprocess.run(['docker','exec',tmp,'sh','-c',f'grep -qx {marker} /proc/1/comm && exec "$@"','probe',*ready],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            if r.returncode == 0: break
            time.sleep(1)
        else: raise RuntimeError('Instancia de ensayo no disponible: '+src)
        if pg:
            # Roles referenciados por políticas RLS, sin copiar contraseñas ni privilegios.
            sql = "SELECT format('CREATE ROLE %I;',rolname) FROM pg_roles WHERE rolname <> 'postgres' AND rolname !~ '^pg_'"
            roles = docker('exec',src,'sh','-ec','exec psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$1"','roles',sql,capture_output=True).stdout
            docker('exec','-i',tmp,'psql','-X','-v','ON_ERROR_STOP=1','-U','postgres',input=roles,stdout=subprocess.DEVNULL)
        restore = ['pg_restore','--exit-on-error','--no-owner','--no-acl','-U','postgres','-d','postgres'] if pg else ['mariadb','-uroot','restored']
        with dump.open('rb') as data: docker('exec','-i',tmp,*restore,stdin=data,stdout=subprocess.DEVNULL)
        print('Restauración lógica local verificada:',src,flush=True)
    finally:
        docker('rm','-f','-v',tmp,stdout=subprocess.DEVNULL)
print('Copias relacionales verificadas:',dest)
