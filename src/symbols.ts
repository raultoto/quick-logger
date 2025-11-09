/**
 * Internal symbols for private properties
 * Using symbols prevents property collisions and is faster than WeakMap
 */

// Core symbols
export const levelValSym = Symbol('quicklog.levelVal');
export const levelsSym = Symbol('quicklog.levels');
export const chindingsSym = Symbol('quicklog.chindings');
export const streamSym = Symbol('quicklog.stream');
export const coloredSym = Symbol('quicklog.colored');
export const contextSym = Symbol('quicklog.context');

// Cache symbols
export const lsCacheSym = Symbol('quicklog.lsCache');
export const colorCacheSym = Symbol('quicklog.colorCache');

// Function symbols
export const writeSym = Symbol('quicklog.write');
export const writeJsonSym = Symbol('quicklog.writeJson');

// Serializer symbols
export const serializersSym = Symbol.for('quicklog.serializers');
export const stringifySym = Symbol('quicklog.stringify');

// Level symbols
export const setLevelSym = Symbol('quicklog.setLevel');
export const getLevelSym = Symbol('quicklog.getLevel');

