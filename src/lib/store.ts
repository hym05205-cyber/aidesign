import { Project, Asset, Screen, GenerationHistory, CopyPlan, WorkflowSnapshot, Member, AutoDesignSession } from './types';
import fs from 'fs';
import path from 'path';

// ============ 持久化存储（JSON 文件，重启不丢失） ============

const DATA_DIR = path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

interface GlobalStore {
  projects: Map<string, Project>;
  assets: Map<string, Asset[]>;
  screens: Map<string, Screen[]>;
  histories: Map<string, GenerationHistory[]>;
  copyPlans: Map<string, CopyPlan>;
  snapshots: Map<string, WorkflowSnapshot[]>;
  autoDesignSessions: Map<string, AutoDesignSession>;
  // 用户-项目映射
  userProjects: Map<string, string[]>; // userId -> projectIds
}

function getStore(): GlobalStore {
  const key = '__ecommerce_design_store__';
  const g = globalThis as Record<string, unknown>;
  if (!g[key]) {
    const store = loadFromDisk();
    g[key] = store;
  }
  // 确保旧 store 有 userProjects 字段（兼容旧版本）
  const store = g[key] as GlobalStore;
  if (!store.userProjects) {
    store.userProjects = new Map<string, string[]>();
  }
  if (!store.autoDesignSessions) {
    store.autoDesignSessions = new Map<string, AutoDesignSession>();
  }
  return store;
}

// ============ 文件持久化 ============

interface SerializedStore {
  projects: [string, Project][];
  assets: [string, Asset[]][];
  screens: [string, Screen[]][];
  histories: [string, GenerationHistory[]][];
  copyPlans: [string, CopyPlan][];
  snapshots: [string, WorkflowSnapshot[]][];
  autoDesignSessions: [string, AutoDesignSession][];
  userProjects: [string, string[]][];
}

function createEmptyStore(): GlobalStore {
  return {
    projects: new Map<string, Project>(),
    assets: new Map<string, Asset[]>(),
    screens: new Map<string, Screen[]>(),
    histories: new Map<string, GenerationHistory[]>(),
    copyPlans: new Map<string, CopyPlan>(),
    snapshots: new Map<string, WorkflowSnapshot[]>(),
    autoDesignSessions: new Map<string, AutoDesignSession>(),
    userProjects: new Map<string, string[]>(),
  };
}

function loadFromDisk(): GlobalStore {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return createEmptyStore();
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const data: SerializedStore = JSON.parse(raw);
    return {
      projects: new Map(data.projects || []),
      assets: new Map(data.assets || []),
      screens: new Map(data.screens || []),
      histories: new Map(data.histories || []),
      copyPlans: new Map(data.copyPlans || []),
      snapshots: data.snapshots ? new Map(data.snapshots) : new Map(),
      autoDesignSessions: data.autoDesignSessions ? new Map(data.autoDesignSessions) : new Map(),
      userProjects: data.userProjects ? new Map(data.userProjects) : new Map(),
    };
  } catch (err) {
    console.error('[Store] 加载持久化数据失败，使用空存储:', err);
    return createEmptyStore();
  }
}

function saveToDisk(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const store = getStore();
    const data: SerializedStore = {
      projects: Array.from(store.projects.entries()),
      assets: Array.from(store.assets.entries()),
      screens: Array.from(store.screens.entries()),
      histories: Array.from(store.histories.entries()),
      copyPlans: Array.from(store.copyPlans.entries()),
      snapshots: store.snapshots ? Array.from(store.snapshots.entries()) : [],
      autoDesignSessions: store.autoDesignSessions ? Array.from(store.autoDesignSessions.entries()) : [],
      userProjects: store.userProjects ? Array.from(store.userProjects.entries()) : [],
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Store] 持久化写入失败:', err);
  }
}

function scheduleSave(): void {
  saveToDisk();
}

// ============ 用户隔离辅助 ============

/** 获取用户的项目ID列表 */
function getUserProjectIds(userId: string | undefined): string[] {
  if (!userId) {
    // 无用户时，返回所有项目（兼容旧行为）
    return Array.from(getStore().projects.keys());
  }
  return getStore().userProjects.get(userId) || [];
}

/** 绑定项目到用户 */
function bindProjectToUser(userId: string | undefined, projectId: string): void {
  if (!userId) return;
  const store = getStore();
  const ids = store.userProjects.get(userId) || [];
  if (!ids.includes(projectId)) {
    ids.push(projectId);
    store.userProjects.set(userId, ids);
  }
}

// ============ 项目 CRUD ============

export function createProject(data: Omit<Project, 'id' | 'status' | 'productIdentityJson' | 'styleLockJson' | 'sceneLockJson' | 'currentTemplateId' | 'copyPlanJson' | 'completedPhases' | 'firstScreenApproved' | 'createdAt' | 'updatedAt'> | Project, userId?: string): Project {
  const { projects, assets, screens, histories } = getStore();
  const now = new Date().toISOString();
  if ('id' in data && data.id) {
    const project = data as Project;
    if (!project.createdAt) project.createdAt = now;
    if (!project.updatedAt) project.updatedAt = now;
    projects.set(project.id, project);
    if (!assets.has(project.id)) assets.set(project.id, []);
    if (!screens.has(project.id)) screens.set(project.id, []);
    if (!histories.has(project.id)) histories.set(project.id, []);
    bindProjectToUser(userId, project.id);
    scheduleSave();
    return project;
  }
  const id = generateId();
  const project: Project = {
    ...(data as Omit<Project, 'id'>),
    id,
    status: (data as Partial<Project>).status || 'EMPTY',
    productIdentityJson: null,
    styleLockJson: null,
    sceneLockJson: null,
    currentTemplateId: null,
    copyPlanJson: null,
    completedPhases: [],
    firstScreenApproved: false,
    createdAt: now,
    updatedAt: now,
  };
  projects.set(id, project);
  assets.set(id, []);
  screens.set(id, []);
  histories.set(id, []);
  bindProjectToUser(userId, id);
  scheduleSave();
  return project;
}

export function listProjects(userId?: string): Project[] {
  const store = getStore();
  const ids = getUserProjectIds(userId);
  if (!userId) {
    return Array.from(store.projects.values());
  }
  return ids.map(id => store.projects.get(id)).filter((p): p is Project => !!p);
}

export function getProject(id: string): Project | undefined {
  return getStore().projects.get(id);
}

export function updateProject(id: string, updates: Partial<Project>): Project | undefined {
  const { projects } = getStore();
  const project = projects.get(id);
  if (!project) return undefined;
  const updated = { ...project, ...updates, updatedAt: new Date().toISOString() };
  projects.set(id, updated);
  scheduleSave();
  return updated;
}

export function getOrCreateDefaultProject(userId?: string): Project {
  const { projects, assets, screens, histories } = getStore();
  const ids = getUserProjectIds(userId);
  // 找到属于该用户的第一个项目
  for (const id of ids) {
    const p = projects.get(id);
    if (p) return p;
  }
  // 无用户时，兼容旧行为：返回任意第一个项目
  if (!userId) {
    const existing = projects.values().next().value;
    if (existing) return existing;
  }

  return createProject({
    name: '我的项目',
    productName: '',
    brandName: '',
    platform: 'Tmall / JD / Shopify',
    aspectRatio: '9:16',
    screenCount: 6,
    baseInfo: '',
    sellingPoints: '',
    visualKeywords: '',
    productSize: '',
    materialCraft: '',
    targetAudience: '',
  }, userId);
}

// ============ 资产 ============

export function getAssets(projectId: string): Asset[] {
  return getStore().assets.get(projectId) || [];
}

export function addAsset(projectId: string, asset: Omit<Asset, 'id' | 'projectId' | 'createdAt'>): Asset {
  const { assets } = getStore();
  const id = generateId();
  const newAsset: Asset = { ...asset, id, projectId, createdAt: new Date().toISOString() };
  const list = assets.get(projectId) || [];
  list.push(newAsset);
  assets.set(projectId, list);
  scheduleSave();
  return newAsset;
}

export function deleteAsset(projectId: string, assetId: string): boolean {
  const { assets } = getStore();
  const list = assets.get(projectId);
  if (!list) return false;
  const idx = list.findIndex((a) => a.id === assetId);
  if (idx === -1) return false;
  list.splice(idx, 1);
  assets.set(projectId, list);
  scheduleSave();
  return true;
}

// ============ 屏幕 ============

export function getScreens(projectId: string): Screen[] {
  return getStore().screens.get(projectId) || [];
}

export function setScreens(projectId: string, newScreens: Screen[]): void {
  getStore().screens.set(projectId, newScreens);
  scheduleSave();
}

export function updateScreen(projectId: string, screenIndex: number, updates: Partial<Screen>): Screen | undefined {
  const { screens } = getStore();
  const list = screens.get(projectId);
  if (!list) return undefined;
  const idx = list.findIndex((s) => s.index === screenIndex);
  if (idx === -1) return undefined;
  list[idx] = { ...list[idx], ...updates };
  screens.set(projectId, list);
  scheduleSave();
  return list[idx];
}

export function ensureScreens(projectId: string, count: number): Screen[] {
  const { screens } = getStore();
  const list = screens.get(projectId) || [];
  if (list.length >= count) return list;
  for (let i = list.length; i < count; i++) {
    list.push({
      id: `screen-${projectId}-${i}`,
      projectId,
      index: i,
      screenType: null,
      title: i === 0 ? '首屏' : `详情页 ${i}`,
      headline: '',
      subheadline: '',
      bodyCopy: '',
      bulletsJson: '[]',
      imageDescription: '',
      cleanPrompt: '',
      cleanPromptNoText: '',
      negativePrompt: '',
      layoutJson: '{}',
      visualStrategy: '',
      status: 'DRAFT' as const,
      cleanImagePath: null,
      cleanImagePathNoText: null,
      finalImagePath: null,
      referenceOptions: {},
      customReferenceImagePath: null,
    });
  }
  screens.set(projectId, list);
  scheduleSave();
  return list;
}

// ============ 文案规划 ============

export function getCopyPlan(projectId: string): CopyPlan | undefined {
  return getStore().copyPlans.get(projectId);
}

export function setCopyPlan(projectId: string, plan: CopyPlan): void {
  getStore().copyPlans.set(projectId, plan);
  scheduleSave();
}

// ============ 生成历史 ============

export function getHistory(projectId: string): GenerationHistory[] {
  return getStore().histories.get(projectId) || [];
}

export function addHistory(projectId: string, entry: Omit<GenerationHistory, 'id' | 'createdAt'>): GenerationHistory {
  const { histories } = getStore();
  const id = generateId();
  const newEntry: GenerationHistory = { ...entry, id, createdAt: new Date().toISOString() };
  const list = histories.get(projectId) || [];
  list.push(newEntry);
  histories.set(projectId, list);
  scheduleSave();
  return newEntry;
}

// ============ 工作流快照 ============

export function saveSnapshot(projectId: string, meta: { type: string; label: string }) {
  const store = getStore();
  if (!store.snapshots) store.snapshots = new Map();

  const project = store.projects.get(projectId);
  const screens = store.screens.get(projectId) || [];
  const assets = store.assets.get(projectId) || [];
  if (!project) return;

  const existing = store.snapshots.get(projectId) || [];

  const snapshot: WorkflowSnapshot = {
    id: generateId(),
    projectId,
    type: meta.type,
    label: meta.label,
    projectData: { ...project } as Record<string, unknown>,
    screensData: screens.map(s => ({ ...s })),
    assetsData: assets.map(a => ({ ...a })),
    createdAt: new Date().toISOString(),
  };

  existing.push(snapshot);
  store.snapshots.set(projectId, existing);
  scheduleSave();
  return snapshot;
}

export function getSnapshots(projectId: string): WorkflowSnapshot[] {
  const store = getStore();
  return store.snapshots?.get(projectId) || [];
}

export function restoreSnapshot(snapshotId: string, projectId: string): boolean {
  const store = getStore();
  const snapshots = store.snapshots?.get(projectId) || [];
  const snapshot = snapshots.find(s => s.id === snapshotId);
  if (!snapshot) return false;

  const restored = snapshot.projectData as unknown as Project;
  store.projects.set(projectId, restored);
  store.screens.set(projectId, snapshot.screensData.map(s => ({ ...s })));
  store.assets.set(projectId, snapshot.assetsData.map(a => ({ ...a })));

  scheduleSave();
  return true;
}

// ============ 跨项目恢复 ============

export function restoreProjectToCurrent(sourceProjectId: string, targetProjectId: string): boolean {
  const store = getStore();
  const sourceProject = store.projects.get(sourceProjectId);
  if (!sourceProject) return false;

  const targetProject = store.projects.get(targetProjectId);
  if (!targetProject) return false;

  const preservedFields = {
    id: targetProject.id,
    createdAt: targetProject.createdAt,
    updatedAt: new Date().toISOString(),
  };

  const merged = { ...sourceProject, ...preservedFields };
  store.projects.set(targetProjectId, merged);

  const sourceScreens = store.screens.get(sourceProjectId) || [];
  store.screens.set(targetProjectId, sourceScreens.map(s => ({ ...s, projectId: targetProjectId })));

  const sourceAssets = store.assets.get(sourceProjectId) || [];
  store.assets.set(targetProjectId, sourceAssets.map(a => ({ ...a, projectId: targetProjectId })));

  scheduleSave();
  return true;
}

// ============ 删除项目 ============

export function deleteProject(projectId: string): boolean {
  const store = getStore();
  if (!store.projects.has(projectId)) return false;
  store.projects.delete(projectId);
  store.assets.delete(projectId);
  store.screens.delete(projectId);
  store.histories.delete(projectId);
  store.copyPlans.delete(projectId);
  store.snapshots.delete(projectId);
  // 从所有用户的映射中移除
  for (const [userId, ids] of store.userProjects.entries()) {
    const filtered = ids.filter(id => id !== projectId);
    if (filtered.length !== ids.length) {
      store.userProjects.set(userId, filtered);
    }
  }
  scheduleSave();
  return true;
}

// ============ 成员统计 ============

const defaultMembers: Member[] = [
  { id: 'm1', name: '张明', avatar: 'ZM', totalImages: 47, totalProjects: 5, todayImages: 3, detailPages: 28, firstScreens: 12, mainImages: 7, lastActiveAt: new Date().toISOString() },
  { id: 'm2', name: '李雪', avatar: 'LX', totalImages: 32, totalProjects: 3, todayImages: 5, detailPages: 18, firstScreens: 8, mainImages: 6, lastActiveAt: new Date(Date.now() - 3600000).toISOString() },
  { id: 'm3', name: '王芳', avatar: 'WF', totalImages: 21, totalProjects: 2, todayImages: 1, detailPages: 14, firstScreens: 5, mainImages: 2, lastActiveAt: new Date(Date.now() - 7200000).toISOString() },
  { id: 'm4', name: '赵强', avatar: 'ZQ', totalImages: 15, totalProjects: 2, todayImages: 0, detailPages: 10, firstScreens: 3, mainImages: 2, lastActiveAt: new Date(Date.now() - 86400000).toISOString() },
];

export function getMembers(): Member[] {
  const projects = listProjects();
  const allScreens = projects.flatMap(p => getScreens(p.id));
  const generatedScreens = allScreens.filter(s => s.cleanImagePath && !s.cleanImagePath.includes('placeholder'));
  const totalGenerated = generatedScreens.length;
  const today = new Date().toDateString();
  const todayProjects = projects.filter(p => new Date(p.updatedAt).toDateString() === today);

  return defaultMembers.map((m, i) => ({
    ...m,
    totalImages: i === 0 ? totalGenerated : m.totalImages,
    totalProjects: i === 0 ? projects.length : m.totalProjects,
    todayImages: i === 0 ? todayProjects.length * 3 : m.todayImages,
  }));
}

// ============ 自动化设计会话 ============

export function getAutoDesignSession(projectId: string): AutoDesignSession | undefined {
  return getStore().autoDesignSessions?.get(projectId);
}

export function setAutoDesignSession(projectId: string, session: AutoDesignSession): void {
  const store = getStore();
  if (!store.autoDesignSessions) store.autoDesignSessions = new Map();
  store.autoDesignSessions.set(projectId, session);
  scheduleSave();
}

export function updateAutoDesignSession(projectId: string, updates: Partial<AutoDesignSession>): AutoDesignSession | undefined {
  const store = getStore();
  if (!store.autoDesignSessions) return undefined;
  const session = store.autoDesignSessions.get(projectId);
  if (!session) return undefined;
  const updated = { ...session, ...updates, updatedAt: new Date().toISOString() };
  store.autoDesignSessions.set(projectId, updated);
  scheduleSave();
  return updated;
}

// ============ 工具 ============

function generateId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
