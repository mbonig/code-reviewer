// Usage: node scripts/next-version.js <package.json version> [registry latest]
// Prints the version to publish.

const parse = (v) => v.split('-')[0].split('.').map(Number);

export function compare(a, b) {
  const [pa, pb] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export function nextVersion(local, registry) {
  if (!registry || compare(local, registry) > 0) return local;
  const [maj, min, pat] = parse(registry);
  return `${maj}.${min}.${pat + 1}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(nextVersion(process.argv[2], process.argv[3]));
}
