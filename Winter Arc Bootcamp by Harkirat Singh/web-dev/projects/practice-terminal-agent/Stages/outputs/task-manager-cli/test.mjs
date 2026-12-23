import { TaskStore } from './utils.js';

const store = new TaskStore();
console.log('--- Test: add ---');
const t1 = store.addTask('Test task 1');
console.assert(t1.title==='Test task 1','add task title');
console.assert(store.tasks.length>0,'store not empty');
console.log('--- Test: list ---');
const list=store.listTasks();
console.assert(list.length>0,'list not empty');
console.log('--- Test: complete ---');
const comp=store.completeTask(t1.id);
console.assert(comp,'complete returned true');
console.assert(store.tasks.find(t=>t.id===t1.id).completed,'task completed flag');
console.log('--- Test: delete ---');
const del=store.deleteTask(t1.id);
console.assert(del,'delete returned true');
console.assert(!store.tasks.find(t=>t.id===t1.id),'task removed');
console.log('All tests passed');
