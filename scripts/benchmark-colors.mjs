const implementationColors = [
  ['Goose ·', '#111111'],
  ['C# ·', '#2f6f5e'],
  ['Visual Basic ·', '#59a5e0'],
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
  ['Nim ·', '#ffcc00'],
  ['Crystal ·', '#398b84'],
  ['Zig ·', '#2e8b57'],
  ['Dart ·', '#0086a8'],
  ['V ·', '#568f31'],
  ['Blood ·', '#9b2c4a'],
];

export function implementationColor(label) {
  return implementationColors.find(([prefix]) => label.startsWith(prefix))?.[1] ?? '#64748b';
}
