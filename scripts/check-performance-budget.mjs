import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {evaluatePerformanceBudget} from '../src/benchmark/performanceBudget.js';

const root=process.cwd();
const budgetPath=path.join(root,'docs/performance/cp02-m5-high-spawn-v1.json');

const input=process.argv[2];
assert.ok(input,'Usage: node scripts/check-performance-budget.mjs <world-performance-qa.json>');
const [budget,report]=await Promise.all([readFile(budgetPath,'utf8').then(JSON.parse),readFile(path.resolve(input),'utf8').then(JSON.parse)]);
const observation=report.observation??report.current??report.baseline??report;
const result=evaluatePerformanceBudget(observation,budget);
console.log(JSON.stringify(result,null,2));
if(!result.pass)process.exitCode=1;
