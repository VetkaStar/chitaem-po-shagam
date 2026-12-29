import path from 'node:path';
// Resolve the same authored additions and migrations as the running trainers.
// Raw supplier JSON deliberately excludes the app's own tasks.
export async function appBank(server) {
  const file = path.resolve(
    import.meta.dirname,
    '../lib/curriculum/bundled.ts',
  );
  const { loadBundledSupply } = await server.ssrLoadModule(file);
  return (await loadBundledSupply()).curriculum;
}
