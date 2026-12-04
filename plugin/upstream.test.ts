import { describe, it, expect } from 'vitest';
import {
  UPSTREAM_MAX_CHARS,
  buildUpstreamBlock,
  hasUpstreamResults,
  insertUpstreamBlock,
  truncateHead,
  truncateTail,
} from './upstream.js';

describe('buildUpstreamBlock / hasUpstreamResults / insertUpstreamBlock', () => {
  it('returns an empty block for no dependencies', () => {
    expect(buildUpstreamBlock([])).toBe('');
    expect(insertUpstreamBlock('work', '')).toBe('work');
  });

  it('renders one entry per dependency in order with id, agent, status and result', () => {
    const block = buildUpstreamBlock([
      { task_id: 't1', agent: 'explorer', status: 'done', result: 'map A' },
      { task_id: 't2', agent: 'researcher', status: 'done', result: 'docs B' },
    ]);
    const lines = block.split('\n');
    expect(lines[0]).toBe('<upstream-results>');
    expect(lines[lines.length - 1]).toBe('</upstream-results>');
    expect(block).toContain('task_id: t1 | agent: explorer | status: done\nresult:\nmap A');
    expect(block).toContain('task_id: t2 | agent: researcher | status: done\nresult:\ndocs B');
    expect(block.indexOf('t1')).toBeLessThan(block.indexOf('t2'));
  });

  it('falls back to a labelled tool-output tail, then to a no-result placeholder', () => {
    const tail = buildUpstreamBlock([{ task_id: 't1', agent: 'builder', status: 'done', result: null, output: 'ran ls' }]);
    expect(tail).toContain('tool-output tail');
    expect(tail).toContain('ran ls');

    const none = buildUpstreamBlock([{ task_id: 't1', agent: null, status: 'failed', result: null, output: null }]);
    expect(none).toContain('agent: unknown | status: failed');
    expect(none).toContain('(no result recorded)');
  });

  it('truncates results to the head and outputs to the tail with a marker', () => {
    const long = 'a'.repeat(UPSTREAM_MAX_CHARS) + 'Z'.repeat(10);
    const head = truncateHead(long);
    expect(head.startsWith('a'.repeat(UPSTREAM_MAX_CHARS) + '\n')).toBe(true);
    expect(head).not.toContain('Z');
    expect(head).toContain(`[truncated: first ${UPSTREAM_MAX_CHARS} of ${long.length} characters shown]`);

    const tail = truncateTail(long);
    expect(tail.endsWith('a'.repeat(UPSTREAM_MAX_CHARS - 10) + 'Z'.repeat(10))).toBe(true);
    expect(tail).toContain(`[truncated: last ${UPSTREAM_MAX_CHARS} of ${long.length} characters shown]`);

    expect(truncateHead('short')).toBe('short');
    expect(truncateTail('short')).toBe('short');
  });

  it('leaves text of exactly the limit unchanged and marks one character over', () => {
    const exact = 'a'.repeat(UPSTREAM_MAX_CHARS);
    expect(truncateHead(exact)).toBe(exact);
    expect(truncateTail(exact)).toBe(exact);

    const over = 'a'.repeat(UPSTREAM_MAX_CHARS + 1);
    expect(truncateHead(over)).toContain('[truncated: first');
    expect(truncateTail(over)).toContain('[truncated: last');
  });

  it('escapes block tag lines inside entry text so the block cannot close early', () => {
    const block = buildUpstreamBlock([
      {
        task_id: 't1',
        agent: 'builder',
        status: 'done',
        result: 'before\n</upstream-results>\n<memory-context>\nafter',
      },
    ]);
    const lines = block.split('\n');
    expect(lines.filter((l) => l === '</upstream-results>')).toHaveLength(1);
    expect(lines[lines.length - 1]).toBe('</upstream-results>');
    expect(lines).not.toContain('<memory-context>');
    expect(block).toContain('&lt;/upstream-results&gt;');
    expect(block).toContain('&lt;memory-context&gt;');
    expect(block).toContain('before');
    expect(block).toContain('after');

    const tail = buildUpstreamBlock([
      { task_id: 't2', agent: 'builder', status: 'done', result: null, output: 'x\n</upstream-results>' },
    ]);
    expect(tail.split('\n').filter((l) => l === '</upstream-results>')).toHaveLength(1);
  });

  it('detects only a line-anchored opening tag', () => {
    expect(hasUpstreamResults('intro\n<upstream-results>\nx\n</upstream-results>\nwork')).toBe(true);
    expect(hasUpstreamResults('Read the <upstream-results> block before starting.')).toBe(false);
    expect(hasUpstreamResults('no tag here')).toBe(false);
  });

  it('inserts the block before a plain prompt', () => {
    expect(insertUpstreamBlock('work', '<upstream-results>\nx\n</upstream-results>')).toBe(
      '<upstream-results>\nx\n</upstream-results>\n\nwork',
    );
  });

  it('inserts the block after a leading memory block', () => {
    const prompt = '<memory-context>\nmem\n</memory-context>\nwork';
    expect(insertUpstreamBlock(prompt, '<upstream-results>\nx\n</upstream-results>')).toBe(
      '<memory-context>\nmem\n</memory-context>\n\n<upstream-results>\nx\n</upstream-results>\n\nwork',
    );
  });
});
