import { promises as fs } from 'fs';
import path from 'path';

export interface Task {
  id: number;
  title: string;
  completed: boolean;
}

export class TaskStore {
  private filePath: string;
  private _tasks: Task[] = [];
  constructor() {
    const dir = path.resolve(process.cwd(), 'task-manager-cli');
    this.filePath = path.join(dir, 'tasks.json');
    this.load();
  }

  private async load() {
    try {
      const data = await fs.readFile(this.filePath, 'utf-8');
      this._tasks = JSON.parse(data) as Task[];
    } catch (e) {
      // if file missing or corrupted, start fresh
      this._tasks = [];
      await this.save();
    }
  }

  private async save() {
    await fs.writeFile(this.filePath, JSON.stringify(this._tasks, null, 2));
  }

  get tasks(): Task[] {
    return this._tasks;
  }

  async addTask(title: string): Promise<Task> {
    const id = this._tasks.length ? Math.max(...this._tasks.map(t=>t.id))+1 : 1;
    const task: Task = { id, title, completed: false };
    this._tasks.push(task);
    await this.save();
    return task;
  }

  listTasks(): Task[] { return [...this._tasks]; }

  async completeTask(id: number): Promise<boolean> {
    const t = this._tasks.find(t=>t.id===id);
    if (!t) return false;
    t.completed = true;
    await this.save();
    return true;
  }

  async deleteTask(id: number): Promise<boolean> {
    const idx = this._tasks.findIndex(t=>t.id===id);
    if (idx===-1) return false;
    this._tasks.splice(idx,1);
    await this.save();
    return true;
  }
}
