# Task Manager CLI

A simple command line task manager written in TypeScript.

## Install

```bash
npm install -g typescript
npm install -g ts-node
```

## Build

```bash
npx tsc task-manager-cli/tasks.ts --module ES2020 --outDir dist
```

## Run

```bash
node dist/tasks.js
```

## Usage

```
task> add Buy milk
Added task 1: Buy milk

task> list
1. [ ] Buy milk

task> complete 1
Task completed

task> delete 1
Task deleted
```

## Tests

```bash
node task-manager-cli/test.mjs
```
