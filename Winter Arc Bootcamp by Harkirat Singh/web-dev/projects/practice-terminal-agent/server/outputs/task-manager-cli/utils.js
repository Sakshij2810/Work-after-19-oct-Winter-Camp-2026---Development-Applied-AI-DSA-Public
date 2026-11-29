import fs from 'fs';
import path from 'path';

export class Task {
  constructor(id, title, completed) {
    this.id = id;
    this.title = title;
    this.completed = completed;
  }
}

const DATA_FILE = path.resolve('tasks.json');

export class TaskStore {
  constructor() {
    this.tasks = [];
    this.nextId = 1;
    this.load();
  }

  load() {
    try {
      if (!fs.existsSync(DATA_FILE)) return;
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        this.tasks = parsed.map((t) => new Task(
          typeof t.id === 'number' ? t.id : 0,
          typeof t.title === 'string' ? t.title : '',
          !!t.completed
        ));
        this.nextId = this.tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;
      }
    } catch (_) {
      console.warn('Failed to load tasks, starting fresh.');
      this.tasks = [];
    }
  }

  save() {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.tasks, null, 2), 'utf8');
    } catch (e) {
      console.error('Failed to save tasks:', e);
    }
  }

  addTask(title) {
    const task = new Task(this.nextId++, title, false);
    this.tasks.push(task);
    this.save();
    return task;
  }

  listTasks() {
    return [...this.tasks];
  }

  completeTask(id) {
    const task = this.tasks.find((t) => t.id === id);
    if (!task) return false;
    task.completed = true;
    this.save();
    return true;
  }

  deleteTask(id) {
    const idx = this.tasks.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    this.tasks.splice(idx, 1);
    this.save();
    return true;
  }
}
