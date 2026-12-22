// Display aliases reviewed against the published Google archive.
// Keep the original labels in the source archive.
const aliases = new Map([
  ['python', 'Python'],
  ['phyton', 'Python'],
  ['javascript', 'JavaScript'],
  ['javascipt', 'JavaScript'],
  ['node', 'Node.js'],
  ['nodejs', 'Node.js'],
  ['node.js', 'Node.js'],
  ['react', 'React'],
  ['reactjs', 'React'],
  ['react.js', 'React'],
  ['go', 'Go'],
  ['golang', 'Go'],
  ['vue', 'Vue.js'],
  ['vuejs', 'Vue.js'],
  ['vue.js', 'Vue.js'],
  ['c++', 'C++'],
  ['cpp', 'C++'],
  ['postgres', 'PostgreSQL'],
  ['postgresql', 'PostgreSQL'],
]);

export function canonicalTechnologyLabel(label) {
  return aliases.get(label.trim().toLowerCase()) ?? label;
}
