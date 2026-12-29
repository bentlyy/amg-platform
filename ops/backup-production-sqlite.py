"""Snapshots SQLite en caliente. Ejecutar dentro del contenedor auxiliar, sin red."""
import pathlib
import sqlite3
import sys

root, dest = map(pathlib.Path, sys.argv[1:])
sources = [p for p in root.rglob('*') if p.is_file() and p.suffix in ('.db', '.sqlite', '.sqlite3')]
if not sources:
    sys.exit('Sin bases SQLite en el volumen; revisar inventario.')
for path in sources:
    target = dest / path.relative_to(root)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        sys.exit('El destino ya existe.')
    with sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True) as source, sqlite3.connect(target) as copy:
        source.backup(copy, pages=256, sleep=0.1)
    source.close()
    copy.close()
    # Restaurar el snapshot, no comprobar simplemente el fichero de origen.
    with sqlite3.connect(target.resolve().as_uri() + '?mode=ro', uri=True) as saved, sqlite3.connect(':memory:') as restored:
        saved.backup(restored)
        if restored.execute('pragma integrity_check').fetchall() != [('ok',)] or restored.execute('pragma foreign_key_check').fetchone():
            sys.exit('Fallo de integridad en la restauración.')
    print('Restauración SQLite verificada:', path.name)
