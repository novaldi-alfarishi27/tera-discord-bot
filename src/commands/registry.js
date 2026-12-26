const commands = new Map();
const aliases = new Map();

export function define(def) {
  commands.set(def.name, def);
  for (const a of def.aliases ?? []) aliases.set(a, def.name);
}

export function resolve(name) {
  const key = name.toLowerCase();
  const canonical = aliases.get(key) ?? key;
  return commands.get(canonical);
}

export function all() {
  return [...commands.values()];
}
