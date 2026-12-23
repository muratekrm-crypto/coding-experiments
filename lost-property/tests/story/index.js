// So that `node --test tests/story/` works, too: a folder is run by its index.
for (const name of ['verdicts', 'days', 'saves', 'random', 'data', 'docs', 'text', 'day1']) await import(`./${name}.test.ts`);
