const implementationColors = [
  ['Goose ·', '#719c29'],
  ['C# ·', '#512bd4'],
  ['Visual Basic ·', '#68217a'],
  ['C++ /', '#416b9b'],
  ['C /', '#587da5'],
  ['Go ·', '#00a3c4'],
  ['Java ·', '#d66d24'],
  ['JavaScript /', '#a98b00'],
  ['Python /', '#d4a017'],
  ['PHP ·', '#777bb4'],
  ['Ruby ·', '#c0394b'],
  ['Rust ·', '#b85c2c'],
  ['Julia ·', '#8c54a2'],
  ['Lua /', '#285b9a'],
  ['Nim ·', '#788c18'],
  ['Crystal ·', '#398b84'],
  ['Dart ·', '#0086a8'],
  ['V ·', '#568f31'],
];

export function implementationColor(label) {
  return implementationColors.find(([prefix]) => label.startsWith(prefix))?.[1] ?? '#64748b';
}
