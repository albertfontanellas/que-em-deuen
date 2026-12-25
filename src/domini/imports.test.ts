import { expect, it } from 'vitest';
import { formatImport, llegeixImport } from './imports';

it('llegeix imports en català i amb punt decimal', () => {
  for (const [t, c] of [['123,45', 12345], ['123.45', 12345], ['123,4', 12340], ['1.234', 123400], ['1.234,56', 123456], ['1,234.56', 123456], [' 1234 € ', 123400], ['0,07', 7]] as const)
    expect(llegeixImport(t)).toBe(c);
});
it('rebutja el que no entén', () => {
  for (const t of ['', 'abc', '1,234,5', '12,345,', '-5', '1.23.4', '1e5', '99999999999']) expect(llegeixImport(t)).toBeNull();
});
it('escriu imports', () => {
  expect(formatImport(123456789)).toBe('1.234.567,89\u00a0€');
  expect(formatImport(-5)).toBe('−0,05\u00a0€');
  expect(formatImport(100, { signe: true })).toBe('+1,00\u00a0€');
});
