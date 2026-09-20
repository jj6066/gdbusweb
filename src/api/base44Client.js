// Base44 SDK 脫離 - 本機模擬層
// 此檔案提供本地開發所需的 mock base44 API 介面
// 所有方法返回模擬資料，不會進行真實的 API 呼叫

/**
 * 登入認證狀態的儲存鍵
 * 必須先定義此常數，否則物件初始化時會引用未完成的 base44
 */
const AUTH_STORAGE_KEY = 'gdbusweb_auth_state';

/**
 * 在物件外部定義基礎狀態，避免在物件Literal中引用 base44
 * 這可解決 "Cannot access 'base44' before initialization" 錯誤
 */
let authState = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || '{"isLoggedIn": false, "role": "passenger", "name": "訪客"}');

/**
 * Mock auth 物件
 * 提供登入、登出、當前使用者等功能的本地模擬
 * 所有方法對應要求的介面：base44.auth.me, loginViaEmailPassword, logout, 等
 */
const base44Auth = {
  /** 本地存儲鍵名 */
  STORAGE_KEY: AUTH_STORAGE_KEY,

  /** 檢查是否已登入 - 對應 base44.auth.isAuthenticated */
  get isAuthenticated() {
    return authState.isLoggedIn;
  },

  /** 取得當前使用者 - 對應 base44.auth.me */
  async me() {
    return authState;
  },

  /** 登入 mock (email/password) - 對應 base44.auth.loginViaEmailPassword */
  async loginViaEmailPassword(email, password) {
    // 模擬登入成功 - 根據 email/domain 判斷角色
    const isAdmin = email && (email.endsWith('@gdbus.local') || email.includes('admin'));
    authState = {
      isLoggedIn: true,
      role: isAdmin ? 'admin' : 'passenger',
      name: email || '訪客',
      email: email || null
    };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authState));
    return authState;
  },

  /** 登出 - 對應 base44.auth.logout */
  async logout(redirectUrl = '/login') {
    authState = {
      isLoggedIn: false,
      role: 'passenger',
      name: '訪客',
      email: null
    };
    localStorage.removeItem(AUTH_STORAGE_KEY);
    return true;
  },

  /** 重新導向至登入頁 - 對應 base44.auth.redirectToLogin */
  async redirectToLogin(url = '/login') {
    // 在本地環境不實際重新導向，只記錄
    console.log('[base44 mock] Would redirect to:', url);
    return true;
  },

  /** 無縫登入 (Google 等) - mock - 對應 base44.auth.loginWithProvider */
  async loginViaOAuth() {
    console.log('[base44 mock] OAuth login not implemented in local mode');
    return null;
  },

  async loginWithProvider(provider) {
    return this.loginViaOAuth(provider);
  },

  /** 註冊 - 對應 base44.auth.register */
  async register(userData) {
    // 模擬註冊成功，更新認證狀態
    authState = {
      isLoggedIn: true,
      role: 'passenger',
      name: userData.name || '訪客',
      email: userData.email || null
    };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authState));
    return authState;
  },

   /** 驗證碼重發 - 對應 base44.auth.resendOtp */
  async resendOtp() {
    console.log('[base44 mock] OTP resend not implemented in local mode');
    return { success: true };
  },

  async verifyOtp() {
    return { success: true };
  },

  /** 忘記密碼請求 - 對應 base44.auth.resetPasswordRequest */
  async resetPasswordRequest(email) {
    console.log('[base44 mock] Password reset request not implemented in local mode');
    return { success: true };
  },

   /** 重設密碼 - 對應 base44.auth.resetPassword */
  async resetPassword(token, newPassword) {
    console.log('[base44 mock] Password reset not implemented in local mode');
    return { success: true };
  },

  /** 設定 Token - 對應 base44.auth.setToken */
  setToken(token) {
    // 在本地模擬中儲存 token
    authState.token = token;
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authState));
    return true;
  }
};

/**
 * Mock entities 物件
 * 提供 BusStop、ServiceCase、RouteFareMatrix、LostItem 等實體的 list/filter/create/update
 * 對應介面：base44.entities.BusStop.list/filter/create/update,
 *           base44.entities.ServiceCase.list/filter/create/update
 *           base44.entities.RouteFareMatrix.list/filter
 *           base44.entities.LostItem.list/filter/create/update
 */
export const base44Entities = {
  /** BusStop 實體 - list */
  async listBusStops(sortBy = '-created_date', limit = 3700) {
    let data = JSON.parse(localStorage.getItem('gdbusweb_busstops_data') || '[]');
    
    // 排序
    const reverse = sortBy.startsWith('-');
    data.sort((a, b) => {
      const aDate = new Date(a.created_date).getTime();
      const bDate = new Date(b.created_date).getTime();
      return reverse ? bDate - aDate : aDate - bDate;
    });
    return limit ? data.slice(0, limit) : data;
  },

  /** BusStop 實體 - filter */
  async filterBusStops(filters = {}) {
    let data = JSON.parse(localStorage.getItem('gdbusweb_busstops_data') || '[]');
    
    if (filters.route_name) {
      data = data.filter(s => s.route_name && s.route_name.includes(filters.route_name));
    }
    if (filters.company) {
      data = data.filter(s => s.company && s.company.includes(filters.company));
    }
    if (filters.route_original) {
      data = data.filter(s => s.route_original && s.route_original.includes(filters.route_original));
    }
    
    return data;
  },

  /** BusStop 實體 - create */
  async createBusStop(stopData) {
    const stops = JSON.parse(localStorage.getItem('gdbusweb_busstops_data') || '[]');
    const newStop = {
      id: Date.now().toString(),
      created_date: new Date().toISOString(),
      ...stopData
    };
    stops.push(newStop);
    localStorage.setItem('gdbusweb_busstops_data', JSON.stringify(stops));
    return newStop;
  },

  /** BusStop 實體 - update */
  async updateBusStop(id, updatedData) {
    const stops = JSON.parse(localStorage.getItem('gdbusweb_busstops_data') || '[]');
    const index = stops.findIndex(s => s.id === id);
    if (index === -1) throw new Error(`BusStop with id ${id} not found`);
    
    stops[index] = { ...stops[index], ...updatedData, updated_date: new Date().toISOString() };
    localStorage.setItem('gdbusweb_busstops_data', JSON.stringify(stops));
    return stops[index];
  },

  /** ServiceCase 實體 - list */
  async listServiceCases(filters = {}) {
    let data = JSON.parse(localStorage.getItem('gdbusweb_service_cases') || '[]');
    
    if (filters.case_number) {
      data = data.filter(c => c.case_number && c.case_number.includes(filters.case_number));
    }
    if (filters.status) {
      data = data.filter(c => c.status && c.status.includes(filters.status));
    }
    if (filters.route) {
      data = data.filter(c => c.route && c.route.includes(filters.route));
    }
    if (filters.contact_phone) {
      data = data.filter(c => c.contact_phone && c.contact_phone.includes(filters.contact_phone));
    }
    
    // 排序：新的在前
    data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    return data;
  },

  /** ServiceCase 實體 - create */
  async createServiceCase(caseData) {
    const cases = JSON.parse(localStorage.getItem('gdbusweb_service_cases') || '[]');
    const newCase = {
      id: Date.now().toString(),
      case_number: caseData.case_number || `CASE-${Date.now()}`,
      status: 'open',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...caseData
    };
    cases.push(newCase);
    localStorage.setItem('gdbusweb_service_cases', JSON.stringify(cases));
    return newCase;
  },

  /** ServiceCase 實體 - update */
  async updateServiceCase(id, updates) {
    const cases = JSON.parse(localStorage.getItem('gdbusweb_service_cases') || '[]');
    const index = cases.findIndex(c => c.id === id);
    if (index === -1) throw new Error(`ServiceCase with id ${id} not found`);
    
    cases[index] = { 
      ...cases[index], 
      ...updates, 
      updated_at: new Date().toISOString() 
    };
    localStorage.setItem('gdbusweb_service_cases', JSON.stringify(cases));
    return cases[index];
  },

  /** RouteFareMatrix 實體 - list/filter */
  async listRouteFareMatrix(filters = {}) {
    let data = JSON.parse(localStorage.getItem('gdbusweb_fare_matrix') || '[]');
    
    if (filters.route_id) {
      data = data.filter(f => f.route_id && f.route_id.includes(filters.route_id));
    }
    if (filters.fare_data_status) {
      data = data.filter(f => f.fare_data_status && f.fare_data_status.includes(filters.fare_data_status));
    }
    
    return data;
  },

  /** LostItem 實體 - list */
  async listLostItems(filters = {}) {
    let data = JSON.parse(localStorage.getItem('gdbusweb_lost_items') || '[]');
    
    if (filters.route) {
      data = data.filter(i => i.route && i.route.includes(filters.route));
    }
    if (filters.type) {
      data = data.filter(i => i.type && i.type.includes(filters.type));
    }
    
    // 排序：新的在前
    data.sort((a, b) => new Date(b.foundDate) - new Date(a.foundDate));
    
    return data;
  },

  /** LostItem 實體 - create */
  async createLostItem(itemData) {
    const items = JSON.parse(localStorage.getItem('gdbusweb_lost_items') || '[]');
    const newItem = {
      id: Date.now().toString(),
      foundDate: itemData.foundDate || new Date().toISOString().split('T')[0],
      route: itemData.route || '',
      type: itemData.type || '',
      location: itemData.location || '',
      description: itemData.description || '',
      contact: itemData.contact || '',
      claimed: false,
      image_url: itemData.image_url || null
    };
    items.push(newItem);
    localStorage.setItem('gdbusweb_lost_items', JSON.stringify(items));
    return newItem;
  },

  /** LostItem 實體 - update */
  async updateLostItem(id, updates) {
    const items = JSON.parse(localStorage.getItem('gdbusweb_lost_items') || '[]');
    const index = items.findIndex(i => i.id === id);
    if (index === -1) throw new Error(`LostItem with id ${id} not found`);
    
    items[index] = { ...items[index], ...updates, updated_at: new Date().toISOString() };
    localStorage.setItem('gdbusweb_lost_items', JSON.stringify(items));
    return items[index];
  }
};

/**
 * Mock functions 物件
 * 提供 generateCaseNumber、transitPlanner 等函數的模擬
 * 對應介面：base44.functions.invoke
 */
export const base44Functions = {
  /** Generate case number - 用於案件建立 */
  async invokeGenerateCaseNumber(caseType) {
    const timestamp = new Date().toISOString().replace(/[:.-]/g, '');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const prefix = caseType || 'CASE';
    return `${prefix}-${timestamp}-${random}`;
  },

  /** Functions - invoke 匯總入口 */
  async invoke(action, params = {}) {
    // 根據 action 類型分派到對應的函數
    switch (action) {
      case 'generateCaseNumber':
        return await this.invokeGenerateCaseNumber(params.caseType);
      
      case 'transitPlanner':
        return await this.invokeTransitPlanner(params.action || 'default', params.query, params.origin, params.destination);
      
      default:
        console.log('[base44 mock] Unknown invoke action:', action);
        return { noResults: true, summary: '未知的操作類型' };
    }
  },

  /** Transit planner - mock 結果 */
  async invokeTransitPlanner(action, query, origin, destination) {
    // 根據 action 類型返回不同的模擬數據
    if (action === 'autocomplete') {
      // 返回預設站點建議
      return [
        { id: '1', description: `中央車站`, place_id: ' central_station' },
        { id: '2', description: `科技園區總站`, place_id: ' tech_park' },
        { id: '3', description: `五福幹線50路終點站`, place_id: ' route_50' }
      ];
    }
    
    // 預設返回空路線（需要實際 Google Maps 金鑰才能真正規劃）
    return {
      routes: [],
      originGeo: null,
      destGeo: null,
      noResults: true,
      hasApiKey: false,
      summary: '模擬模式：需要 Google Maps API 金鑰以獲取真實路線',
      warnings: ['此為本地開發模式，真實路規劃需配置 Google Maps 金鑰']
    };
  }
};

/**
 * Mock integrations.Core 物件
 * 對應介面：base44.integrations.Core.UploadFile, base44.integrations.Core.InvokeLLM
 */
export const base44Integrations = {
  /** UploadFile - 使用 local URL/IndexedDB */
  async invokeUploadFile(file) {
    // 將檔案轉為本地 URL 用於預覽
    if (file instanceof File || file instanceof Blob) {
      const localUrl = URL.createObjectURL(file);
      return { 
        success: true, 
        local_url: localUrl,
        warning: '此為臨時本地 URL，頁面重整後可能無效',
        demo_mode: true
      };
    }
    
    if (file && typeof file === 'object' && file.url) {
      return { 
        success: true, 
        local_url: file.url,
        warning: '使用提供的 URL',
        demo_mode: true
      };
    }
    
    return { success: false, error: '無效的檔案物件' };
  },

   /** InvokeLLM - mock 回覆，標記開發模式 */
  async invokeInvokeLLM(messages, options = {}) {
    // 構建一個明確的 mock 回覆，註記為開發模式
    const demoReply = {
      role: 'assistant',
      content: `⚠️ **開發模式回覆** ⚠️\n\n此為本地開發環境的 LLM 模擬回覆。\n\n對話內容: ${JSON.stringify(messages.slice(-3).map(m => m.content || m).join(' | '))}\n\n若要使用真實 Ollama/LLM，請配置後端代理。`,
      timestamp: new Date().toISOString(),
      demo_mode: true,
      source: 'local_mock'
    };
    
    // 模擬 API 延遲
    await new Promise(resolve => setTimeout(resolve, 500));
    
    return demoReply;
  }
};

/**
 * 本地資料種子 - 預置一些常用的基礎資料
 * 僅在首次啟動時執行，建立預設的站點、票價、案件等資料
 */
export const base44SeedData = {
  /** 初始化本地種子數據 (僅在首次啟動時執行) */
  async initialize() {
    // 建立預設公告（如果還不存在）
    const announcementsKey = 'gdbusweb_announcements';
    if (!localStorage.getItem(announcementsKey)) {
      const defaultAnnouncements = [
        {
          id: '1',
          title: '系統維護通知',
          content: '本週三 (2026-09-24) 將進行系統更新，期間可能有 brief 中斷',
          created_at: new Date().toISOString(),
          priority: 'high'
        },
        {
          id: '2', 
          title: '公告測試',
          content: '這是一個測試公告，用於驗證顯示功能',
          created_at: new Date().toISOString(),
          priority: 'low'
        }
      ];
      localStorage.setItem(announcementsKey, JSON.stringify(defaultAnnouncements));
    }
    
    // 建立預設站牌（如果還不存在）
    const busstopsKey = 'gdbusweb_busstops_data';
    if (!localStorage.getItem(busstopsKey)) {
      const defaultStops = [
        { id: '1', route_name: '101', company: '港都客運', station_name: '中央車站', direction_type: '上行', created_date: new Date().toISOString() },
        { id: '2', route_name: '305', company: '港都客運', station_name: '科技園區總站', direction_type: '上行', created_date: new Date().toISOString() },
        { id: '3', route_name: '50', company: '港都客運', station_name: '五福幹線終點站', direction_type: '下行', created_date: new Date().toISOString() },
        { id: '4', route_name: '408', company: '港都客運', station_name: '購物中心總站', direction_type: '上行', created_date: new Date().toISOString() }
      ];
      localStorage.setItem(busstopsKey, JSON.stringify(defaultStops));
    }
    
    // 建立預設票價資料（如果還不存在）
    const fareMatrixKey = 'gdbusweb_fare_matrix';
    if (!localStorage.getItem(fareMatrixKey)) {
      const defaultFareMatrix = [
        { route_id: '101', fare_data_status: 'active', base_fare: 20, currency: 'TWD' },
        { route_id: '305', fare_data_status: 'active', base_fare: 25, currency: 'TWD' },
        { route_id: '50', fare_data_status: 'active', base_fare: 15, currency: 'TWD' }
      ];
      localStorage.setItem(fareMatrixKey, JSON.stringify(defaultFareMatrix));
    }
    
    console.log('[base44 mock] Seed data initialized');
  }
};

// 自動初始化種子數據 (在模組載入時執行，但不會阻塞)
base44SeedData.initialize().catch(console.error);

// Export complete facade - 確保所有介面對應正確
// 這確保頁面可以呼叫: base44.auth, base44.entities, base44.functions, base44.integrations.Core
export const base44 = {
  auth: base44Auth,
  entities: {
    BusStop: {
      list: (...args) => base44Entities.listBusStops(...args),
      filter: (...args) => base44Entities.filterBusStops(...args),
      create: (...args) => base44Entities.createBusStop(...args),
      update: (...args) => base44Entities.updateBusStop(...args)
    },
    ServiceCase: {
      list: (...args) => base44Entities.listServiceCases(...args),
      filter: (...args) => base44Entities.listServiceCases(...args),
      create: (...args) => base44Entities.createServiceCase(...args),
      update: (...args) => base44Entities.updateServiceCase(...args)
    },
    RouteFareMatrix: {
      list: (...args) => base44Entities.listRouteFareMatrix(...args),
      filter: (...args) => base44Entities.listRouteFareMatrix(...args)
    },
    LostItem: {
      list: (...args) => base44Entities.listLostItems(...args),
      create: (...args) => base44Entities.createLostItem(...args),
      update: (...args) => base44Entities.updateLostItem(...args)
    }
  },
  functions: {
    invoke: (...args) => base44Functions.invoke(...args),
    invokeGenerateCaseNumber: (...args) => base44Functions.invokeGenerateCaseNumber(...args)
  },
  integrations: {
    Core: {
      UploadFile: (...args) => base44Integrations.invokeUploadFile(...args),
      InvokeLLM: (...args) => base44Integrations.invokeInvokeLLM(...args)
    }
  }
};

export default base44;
