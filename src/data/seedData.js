// src/data/seedData.js
// Fake demo data that appears when you first open the app.
// Everything here is fictional — you can wipe it in Settings later.

// ── Demo folders ──────────────────────────────────────────────
export const SEED_FOLDERS = [
  { id: 'f1', name: '📓 Personal',    emoji: '📓', createdAt: Date.now() },
  { id: 'f2', name: '🎓 College',     emoji: '🎓', createdAt: Date.now() },
  { id: 'f3', name: '💡 Ideas',       emoji: '💡', createdAt: Date.now() },
  { id: 'f4', name: '📖 Journal',     emoji: '📖', createdAt: Date.now() },
  { id: 'f5', name: '🛍️ Things to Buy',emoji: '🛍️', createdAt: Date.now() },
  { id: 'f6', name: '🌱 Goals',       emoji: '🌱', createdAt: Date.now() },
]

// ── Demo notes ────────────────────────────────────────────────
// body is stored as a TipTap JSON string — the editor reads this format
const makeBody = (...paragraphs) => JSON.stringify({
  type: 'doc',
  content: paragraphs.map(p => {
    if (p.type === 'taskList') {
      return { type: 'taskList', content: p.items.map(t => ({
        type: 'taskItem', attrs: { checked: t.done },
        content: [{ type: 'paragraph', content: [{ type: 'text', text: t.text }] }]
      }))}
    }
    if (p.type === 'bulletList') {
      return { type: 'bulletList', content: p.items.map(t => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }]
      }))}
    }
    if (p.type === 'heading') return { type: 'heading', attrs: { level: p.level || 2 }, content: [{ type: 'text', text: p.text }] }
    return { type: 'paragraph', content: p.text ? [{ type: 'text', text: p.text }] : [] }
  })
})

export const SEED_NOTES = [
  {
    id: 'n1',
    folderId: 'f1',
    title: 'Morning pages ✨',
    preview: 'Today I want to focus on being present and enjoying the little things...',
    body: makeBody(
      { text: 'Today I want to focus on being present and enjoying the little things. 🌸' },
      { text: '' },
      { text: 'Grateful for: warm chai, a good night\'s sleep, and finally finishing that book.' },
      { text: '' },
      { type: 'heading', level: 2, text: 'Intentions for today' },
      { type: 'taskList', items: [
        { text: 'Go for a 20-min walk 🚶', done: false },
        { text: 'Read 10 pages', done: true },
        { text: 'Call Maa', done: false },
      ]},
    ),
    pinned: true,
    createdAt: Date.now() - 1000 * 60 * 5,
    updatedAt: Date.now() - 1000 * 60 * 5,
  },
  {
    id: 'n2',
    folderId: 'f2',
    title: 'Exam prep — Data Structures',
    preview: 'Topics: Trees, Graphs, DP. Practice LeetCode mediums every day.',
    body: makeBody(
      { type: 'heading', level: 2, text: 'Topics to cover' },
      { type: 'taskList', items: [
        { text: 'Trees (BST, AVL) 🌳', done: true },
        { text: 'Graphs — BFS & DFS', done: false },
        { text: 'Dynamic Programming', done: false },
        { text: 'Heaps & Priority Queues', done: false },
      ]},
      { text: '' },
      { type: 'heading', level: 2, text: 'Resources' },
      { type: 'bulletList', items: [
        'CLRS textbook — chapters 12-16',
        'NeetCode roadmap on YouTube',
        '5 LeetCode mediums per day',
      ]},
    ),
    pinned: false,
    createdAt: Date.now() - 1000 * 60 * 60 * 3,
    updatedAt: Date.now() - 1000 * 60 * 60 * 3,
  },
  {
    id: 'n3',
    folderId: 'f3',
    title: 'App idea — recipe tracker 🍜',
    preview: 'What if there was an app that learned your taste preferences...',
    body: makeBody(
      { text: 'What if there was an app that learned your taste preferences and suggested recipes based on what\'s already in your fridge? 🤔' },
      { text: '' },
      { type: 'heading', level: 2, text: 'Core features' },
      { type: 'bulletList', items: [
        'Ingredient inventory (scan barcodes)',
        'AI recipe suggestions',
        'Weekly meal planner',
        'Shopping list generator',
      ]},
      { text: '' },
      { text: 'Could be a weekend project — React Native + Gemini API!' },
    ),
    pinned: false,
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 2,
    updatedAt: Date.now() - 1000 * 60 * 60 * 24 * 2,
  },
  {
    id: 'n4',
    folderId: 'f4',
    title: 'October reflections 🍂',
    preview: 'This month has been a mix of chaos and calm...',
    body: makeBody(
      { text: 'This month has been a mix of chaos and calm. Learning to roll with it. 🍂' },
      { text: '' },
      { type: 'heading', level: 2, text: 'Wins 🏆' },
      { type: 'bulletList', items: [
        'Finished the internship project on time',
        'Started journaling every morning',
        'Reconnected with old friends',
      ]},
      { text: '' },
      { type: 'heading', level: 2, text: 'Work in progress 🌱' },
      { type: 'bulletList', items: [
        'Being more consistent with exercise',
        'Spending less, saving more',
        'Reading before bed instead of scrolling',
      ]},
    ),
    pinned: true,
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 5,
    updatedAt: Date.now() - 1000 * 60 * 60 * 24 * 5,
  },
]


// ── Demo transactions ─────────────────────────────────────────
export const SEED_TRANSACTIONS = [
  { id: 't1', date: '2026-10-27', description: 'Swiggy order 🍕',      category: 'Food',      amount: 249,  type: 'expense' },
  { id: 't2', date: '2026-10-27', description: 'Metro card recharge',  category: 'Transport', amount: 200,  type: 'expense' },
  { id: 't3', date: '2026-10-26', description: 'Coffee at CCD ☕',     category: 'Food',      amount: 180,  type: 'expense' },
  { id: 't4', date: '2026-10-26', description: 'Internship stipend 💸', category: 'Income',    amount: 8000, type: 'income'  },
  { id: 't5', date: '2026-10-25', description: 'Skincare haul 🧴',     category: 'Skincare',  amount: 1250, type: 'expense' },
  { id: 't6', date: '2026-10-24', description: 'Zepto groceries',      category: 'Food',      amount: 560,  type: 'expense' },
  { id: 't7', date: '2026-10-23', description: 'Pocket money 💰',      category: 'Income',    amount: 5000, type: 'income'  },
  { id: 't8', date: '2026-10-22', description: 'Notion subscription',  category: 'Education', amount: 160,  type: 'expense' },
  { id: 't9', date: '2026-10-21', description: 'Shopping — Myntra',    category: 'Shopping',  amount: 1799, type: 'expense' },
  { id: 't10',date: '2026-10-20', description: 'Zomato order 🫕',      category: 'Food',      amount: 340,  type: 'expense' },
]

// ── Demo tasks ────────────────────────────────────────────────
export const SEED_TASKS = [
  { id: 'task1', listId: 'tl1', text: 'Submit DS assignment',          done: false, dueDate: '2026-10-28' },
  { id: 'task2', listId: 'tl1', text: 'Read chapter 5 of DBMS',        done: false, dueDate: null },
  { id: 'task3', listId: 'tl1', text: 'Email professor about project',  done: true,  dueDate: null },
  { id: 'task4', listId: 'tl2', text: 'Buy sunscreen (SPF 50+)',        done: false, dueDate: null },
  { id: 'task5', listId: 'tl2', text: 'Order new earbuds',              done: false, dueDate: null },
]

export const SEED_TASK_LISTS = [
  { id: 'tl1', name: '🎓 College', emoji: '🎓', color: '#007AFF' },
  { id: 'tl2', name: '🛍️ Shopping', emoji: '🛍️', color: '#FF6B9D' },
]

// ── Helper: calculate money summary from transactions ─────────
export function calcMoneySummary(transactions) {
  const income  = transactions.filter(t => t.type === 'income' ).reduce((s, t) => s + t.amount, 0)
  const spent   = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const savings = income - spent
  return { income, spent, remaining: savings, savings }
}
