const { TaskStore } = require('./utils');

// Test adding
const store = new TaskStore();
const initialLen = store.listTasks().length;
store.addTask('Test task');
if(store.listTasks().length !== initialLen+1) { console.error('Add test failed'); process.exit(1);} 

// Test completing
const id = store.listTasks()[store.listTasks().length-1].id;
if(!store.completeTask(id)) { console.error('Complete test failed'); process.exit(1);} 

// Test deleting
if(!store.deleteTask(id)) { console.error('Delete test failed'); process.exit(1);} 

console.log('All tests passed');
