#!/usr/bin/env node
import { readLineSync } from 'readline-sync';
import { TaskStore } from './utils.js';

const store = new TaskStore();

function showHelp() {
  console.log(`Commands:\n  add <title>  - Add a new task\n  list         - List all tasks\n  complete <id> - Mark task as completed\n  delete <id>   - Delete task\n  help         - Show this help\n  exit         - Exit`);
}

async function main() {
  console.log('Task Manager CLI');
  showHelp();
  while (true) {
    const input = readLineSync.question('task> ');
    const [cmd, ...args] = input.trim().split(' ');
    try {
      switch (cmd) {
        case 'add':
          if (!args.length) { console.log('Error: title required'); break; }
          const task = await store.addTask(args.join(' '));
          console.log(`Added task ${task.id}: ${task.title}`);
          break;
        case 'list':
          const list = store.listTasks();
          if (!list.length) console.log('No tasks');
          else list.forEach(t=>console.log(`${t.id}. [${t.completed?'x':' '}] ${t.title}`));
          break;
        case 'complete':
          const idC = Number(args[0]);
          if (isNaN(idC)) { console.log('Error: valid id'); break; }
          if (await store.completeTask(idC)) console.log('Task completed'); else console.log('Not found');
          break;
        case 'delete':
          const idD = Number(args[0]);
          if (isNaN(idD)) { console.log('Error: valid id'); break; }
          if (await store.deleteTask(idD)) console.log('Task deleted'); else console.log('Not found');
          break;
        case 'help':
          showHelp();
          break;
        case 'exit':
          process.exit(0);
          break;
        default:
          console.log('Unknown command. Type help');
      }
    } catch (e) {
      console.error('Error:', e.message);
    }
  }
}

main();
