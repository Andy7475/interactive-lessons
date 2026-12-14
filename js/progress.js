// Saves progress in the browser's local storage.
// Shape: { [lessonId]: { reached, status: { [step]: "passed" | "skipped" }, code: { [key]: text }, done } }

const Progress = {
  KEY: "interactive-lessons-progress-v1",

  all() {
    try {
      return JSON.parse(localStorage.getItem(this.KEY)) || {};
    } catch {
      return {};
    }
  },

  get(lessonId) {
    const data = this.all()[lessonId] || {};
    return { reached: 0, status: {}, code: {}, done: false, ...data };
  },

  save(lessonId, lessonProgress) {
    const data = this.all();
    data[lessonId] = lessonProgress;
    localStorage.setItem(this.KEY, JSON.stringify(data));
  },

  reset(lessonId) {
    const data = this.all();
    delete data[lessonId];
    localStorage.setItem(this.KEY, JSON.stringify(data));
  },
};

window.Progress = Progress;
