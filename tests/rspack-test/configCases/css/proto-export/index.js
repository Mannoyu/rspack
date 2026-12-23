import fs from 'node:fs';
import cycle from './cycle.module.css';
import styles from './style.module.css';
import * as textStyles from './text.module.css';

it('should define own __proto__ data property without computed properties', () => {
  const source = fs.readFileSync(__filename, 'utf-8');
  expect(source).not.toMatch(/\["__proto__"\]\s*:/);
  expect(source).not.toMatch(/get\s+__proto__\s*\(\)/);

  expect(Object.prototype.hasOwnProperty.call(styles, '__proto__')).toBe(true);
  expect(styles.__proto__).toBe('style.module___proto__');
  expect(styles.button).toBe('style.module_button');

  expect(Object.prototype.hasOwnProperty.call(textStyles, '__proto__')).toBe(
    true,
  );
  expect(textStyles.__proto__).toBe('text.module___proto__');
  expect(textStyles.button).toBe('text.module_button');
  expect(textStyles.default).toContain('.text\\.module___proto__');

  expect(Object.prototype.hasOwnProperty.call(cycle, '__proto__')).toBe(true);
  expect(() => cycle.__proto__).not.toThrow();
});
