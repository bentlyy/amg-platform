import { randomBytes } from 'node:crypto';
import { getCoreDb } from '../db/index.js';
import { createUser, findUserByEmail, setUserStatus } from '../domain/users.js';
import { createOrganization, findOrganizationBySlug } from '../domain/organizations.js';
import { createMembership } from '../domain/memberships.js';
import { listProducts } from '../domain/products.js';
import { hashPassword } from '../auth/passwords.js';
import { grantPlatformAdmin, revokePlatformAdmin } from '../domain/platform-admin.js';
import { revokeAllSessionsForUser } from '../domain/sessions.js';

async function main() {
  const [action, email] = process.argv.slice(2);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !['create','revoke'].includes(action)) {
    throw new Error('Uso: platform-admin create|revoke correo');
  }
  getCoreDb();
  if (action === 'revoke') {
    const user = findUserByEmail(email);
    if (!user || !getCoreDb().sqlite.prepare('SELECT 1 FROM platform_admins WHERE user_id=?').get(user.id)) throw new Error('No es una cuenta operadora registrada.');
    getCoreDb().sqlite.transaction(() => {
      revokePlatformAdmin(user.id);
      revokeAllSessionsForUser(user.id);
      setUserStatus(user.id, 'suspended');
    })();
    console.log('Permiso global revocado y cuenta suspendida.');
    return;
  }
  // Password via stdin, never in CLI args, docker env or logs.
  const buffers: Buffer[] = [];
  for await (const chunk of process.stdin) buffers.push(Buffer.from(chunk));
  const password = Buffer.concat(buffers).toString('utf8').replace(/[\r\n]+$/, '');
  if (password.length < 20 || Buffer.byteLength(password,'utf8') > 72) throw new Error('La clave debe tener de 20 a 72 bytes (bcrypt).');
  if (findUserByEmail(email)) throw new Error('Usa un correo nuevo, exclusivo del operador. No se elevan cuentas existentes.');
  const slug = 'amg-platform-ops-' + randomBytes(6).toString('hex');
  if (findOrganizationBySlug(slug)) throw new Error('Colisión de organización. Vuelve a ejecutar.');
  const products = listProducts();
  if (!products.some(p=>p.slug==='portafolio')) throw new Error('Inicia y siembra primero el Core de AMG.');
  const passwordHash = await hashPassword(password);
  const result = getCoreDb().sqlite.transaction(() => {
    if (getCoreDb().sqlite.prepare('SELECT 1 FROM platform_admins LIMIT 1').get()) {
      throw new Error('Ya existe una cuenta operadora con permiso global. Revócala antes de reemplazarla.');
    }
    const org = createOrganization({ name:'AMG Administración', slug });
    const user = createUser({name:'Administrador AMG',email,passwordHash,emailVerifiedAt:new Date().toISOString()});
    createMembership({userId:user.id,organizationId:org.id,role:'owner'});
    grantPlatformAdmin(user.id,org.id);
    return user.id;
  })();
  console.log('Cuenta privada creada. ID Core para Vitaria: '+result);
}
main().catch(e=>{console.error(e instanceof Error ? e.message : 'Operación no completada');process.exitCode=1;});
