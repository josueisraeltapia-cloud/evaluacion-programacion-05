/**
 * InvenTree REST API Client
 * Reference: https://docs.inventree.org/en/latest/api/
 */

export interface InvenTreeConfig {
  baseUrl: string;
  token?: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Part {
  pk: number;
  name: string;
  description?: string;
  IPN?: string;
  category?: number;
  category_name?: string;
  cost?: number;
  price?: number;
  in_stock?: number;
  minimum_stock?: number;
  units?: string;
  active?: boolean;
  purchaseable?: boolean;
  salable?: boolean;
  trackable?: boolean;
  virtual?: boolean;
  dependencies?: string[];
  kits?: string[];
  image?: string;
  thumbnail?: string;
}

export interface PartCategory {
  pk: number;
  name: string;
  description?: string;
  parent?: number | null;
  pathstring?: string;
  part_count?: number;
}

export interface StockItem {
  pk: number;
  part: number;
  part_detail?: Part;
  location?: number | null;
  location_detail?: StockLocation;
  quantity: number;
  serial?: string | null;
  batch?: string | null;
  status?: number;
  status_text?: string;
  notes?: string;
}

export interface StockLocation {
  pk: number;
  name: string;
  description?: string;
  parent?: number | null;
  pathstring?: string;
  items?: number;
}

export interface Company {
  pk: number;
  name: string;
  description?: string;
  website?: string;
  email?: string;
  phone?: string;
  is_supplier?: boolean;
  is_manufacturer?: boolean;
  is_customer?: boolean;
}

export class InvenTreeApiError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = "InvenTreeApiError";
    this.status = status;
    this.data = data;
  }
}

export class InvenTreeClient {
  private baseUrl: string;
  private token?: string;

  constructor(config: InvenTreeConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.token = config.token;
  }

  setToken(token: string) {
    this.token = token;
  }

  private buildUrl(endpoint: string, params?: Record<string, string | number | boolean | undefined>): string {
    const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  async request<T>(
    endpoint: string,
    options: RequestInit & { params?: Record<string, string | number | boolean | undefined> } = {}
  ): Promise<T> {
    const { params, headers, ...fetchOptions } = options;
    const url = this.buildUrl(endpoint, params);

    const requestHeaders = new Headers(headers);
    if (!requestHeaders.has("Content-Type") && !(fetchOptions.body instanceof FormData)) {
      requestHeaders.set("Content-Type", "application/json");
    }
    if (this.token && !requestHeaders.has("Authorization")) {
      requestHeaders.set("Authorization", `Token ${this.token}`);
    }

    const response = await fetch(url, {
      ...fetchOptions,
      headers: requestHeaders,
    });

    if (!response.ok) {
      let errorData: unknown = null;
      try {
        errorData = await response.json();
      } catch {
        errorData = await response.text().catch(() => null);
      }
      throw new InvenTreeApiError(
        response.status,
        `InvenTree API error (${response.status}): ${response.statusText}`,
        errorData
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  // --- Auth ---
  async getToken(username: string, password: string): Promise<{ token: string }> {
    const credentials = btoa(`${username}:${password}`);
    return this.request<{ token: string }>("/api/user/token/", {
      method: "GET",
      headers: {
        Authorization: `Basic ${credentials}`,
      },
    });
  }

  // --- Parts ---
  listParts(params?: { search?: string; category?: number; limit?: number; offset?: number }) {
    return this.request<PaginatedResponse<Part> | Part[]>("/api/part/", { params });
  }

  getPart(pk: number) {
    return this.request<Part>(`/api/part/${pk}/`);
  }

  createPart(data: Partial<Part>) {
    return this.request<Part>("/api/part/", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  updatePart(pk: number, data: Partial<Part>) {
    return this.request<Part>(`/api/part/${pk}/`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  deletePart(pk: number) {
    return this.request<void>(`/api/part/${pk}/`, { method: "DELETE" });
  }

  // --- Part Categories ---
  listCategories(params?: { search?: string; parent?: number; limit?: number; offset?: number }) {
    return this.request<PaginatedResponse<PartCategory> | PartCategory[]>("/api/part/category/", { params });
  }

  getCategory(pk: number) {
    return this.request<PartCategory>(`/api/part/category/${pk}/`);
  }

  // --- Stock Items ---
  listStock(params?: { part?: number; location?: number; search?: string; limit?: number; offset?: number }) {
    return this.request<PaginatedResponse<StockItem> | StockItem[]>("/api/stock/", { params });
  }

  getStockItem(pk: number) {
    return this.request<StockItem>(`/api/stock/${pk}/`);
  }

  createStockItem(data: Partial<StockItem>) {
    return this.request<StockItem>("/api/stock/", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  updateStockItem(pk: number, data: Partial<StockItem>) {
    return this.request<StockItem>(`/api/stock/${pk}/`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  deleteStockItem(pk: number) {
    return this.request<void>(`/api/stock/${pk}/`, { method: "DELETE" });
  }

  // --- Stock Locations ---
  listLocations(params?: { search?: string; parent?: number; limit?: number; offset?: number }) {
    return this.request<PaginatedResponse<StockLocation> | StockLocation[]>("/api/stock/location/", { params });
  }

  getLocation(pk: number) {
    return this.request<StockLocation>(`/api/stock/location/${pk}/`);
  }

  // --- Companies ---
  listCompanies(params?: { search?: string; is_supplier?: boolean; is_customer?: boolean; limit?: number; offset?: number }) {
    return this.request<PaginatedResponse<Company> | Company[]>("/api/company/", { params });
  }

  getCompany(pk: number) {
    return this.request<Company>(`/api/company/${pk}/`);
  }
}

/**
 * Default client instance configured via environment variables.
 * Set PUBLIC_INVENTREE_URL and PUBLIC_INVENTREE_TOKEN (or INVENTREE_TOKEN on server) in .env
 */
export const inventree = new InvenTreeClient({
  baseUrl: import.meta.env.PUBLIC_INVENTREE_URL || "http://127.0.0.1:8000",
  token: import.meta.env.INVENTREE_TOKEN || import.meta.env.PUBLIC_INVENTREE_TOKEN,
});

/**
 * Built-in 24-item catalog dataset for offline/demo consumption.
 */
export const sampleParts: Part[] = [
  { pk: 1, IPN: "RES-10K-0603", name: "Resistor 10kΩ 1% 0603", description: "SMD thick film chip resistor, 0.1W", category_name: "Passives", cost: 0.01, price: 0.02, in_stock: 1450, minimum_stock: 500, units: "pcs", active: true, dependencies: [], kits: ["IoT Starter Kit", "ESP32 Dev Pack"] },
  { pk: 2, IPN: "CAP-100N-0603", name: "Capacitor 100nF 50V X7R", description: "Multilayer ceramic capacitor 0603", category_name: "Passives", cost: 0.01, price: 0.03, in_stock: 2300, minimum_stock: 500, units: "pcs", active: true, dependencies: [], kits: ["IoT Starter Kit", "Power Supply Pack"] },
  { pk: 3, IPN: "MCU-ESP32-S3", name: "ESP32-S3-WROOM-1", description: "Dual-core Wi-Fi & BLE MCU module", category_name: "Microcontrollers", cost: 2.90, price: 4.50, in_stock: 42, minimum_stock: 20, units: "pcs", active: true, dependencies: ["AMS1117-3.3V LDO", "Capacitor 100nF"], kits: ["IoT Starter Kit", "ESP32 Dev Pack"] },
  { pk: 4, IPN: "MCU-STM32F4", name: "STM32F411CEU6", description: "ARM Cortex-M4 100MHz 512KB Flash", category_name: "Microcontrollers", cost: 2.45, price: 3.80, in_stock: 18, minimum_stock: 25, units: "pcs", active: true, dependencies: ["Crystal 16.000MHz", "Capacitor 100nF"], kits: ["Robotics Core Kit"] },
  { pk: 5, IPN: "REG-AMS1117-33", name: "AMS1117-3.3V LDO", description: "1A Low Dropout Voltage Regulator SOT-223", category_name: "Power", cost: 0.12, price: 0.25, in_stock: 310, minimum_stock: 100, units: "pcs", active: true, dependencies: ["Capacitor 100nF"], kits: ["Power Supply Pack", "ESP32 Dev Pack"] },
  { pk: 6, IPN: "CON-USBC-16P", name: "USB-C Receptacle 16-Pin", description: "SMD mid-mount USB Type-C connector", category_name: "Connectors", cost: 0.22, price: 0.45, in_stock: 85, minimum_stock: 50, units: "pcs", active: true, dependencies: ["Resistor 10kΩ"], kits: ["ESP32 Dev Pack"] },
  { pk: 7, IPN: "LED-GRN-0805", name: "LED Green 570nm 0805", description: "Surface mount indicator LED", category_name: "Optoelectronics", cost: 0.02, price: 0.05, in_stock: 920, minimum_stock: 200, units: "pcs", active: true, dependencies: ["Resistor 10kΩ"], kits: ["IoT Starter Kit"] },
  { pk: 8, IPN: "LED-RED-0805", name: "LED Red 625nm 0805", description: "Surface mount indicator LED", category_name: "Optoelectronics", cost: 0.02, price: 0.05, in_stock: 140, minimum_stock: 200, units: "pcs", active: true, dependencies: ["Resistor 10kΩ"], kits: ["IoT Starter Kit"] },
  { pk: 9, IPN: "DIO-1N4148W", name: "1N4148W Fast Switching Diode", description: "100V 150mA SOD-123 diode", category_name: "Semiconductors", cost: 0.02, price: 0.04, in_stock: 640, minimum_stock: 200, units: "pcs", active: true, dependencies: [], kits: ["Power Supply Pack"] },
  { pk: 10, IPN: "MOS-IRLML6402", name: "IRLML6402 P-Channel MOSFET", description: "-20V -3.7A SOT-23 MOSFET", category_name: "Semiconductors", cost: 0.18, price: 0.35, in_stock: 115, minimum_stock: 50, units: "pcs", active: true, dependencies: ["Resistor 10kΩ"], kits: ["Power Supply Pack"] },
  { pk: 11, IPN: "XTAL-16M-3225", name: "Crystal 16.000MHz 18pF", description: "SMD 3.2x2.5mm quartz crystal", category_name: "Timing", cost: 0.20, price: 0.40, in_stock: 210, minimum_stock: 50, units: "pcs", active: true, dependencies: [], kits: ["Robotics Core Kit"] },
  { pk: 12, IPN: "IND-10U-4020", name: "Inductor 10µH 2.1A Shielded", description: "SMD power inductor 4x4x2mm", category_name: "Passives", cost: 0.30, price: 0.55, in_stock: 74, minimum_stock: 40, units: "pcs", active: true, dependencies: [], kits: ["Power Supply Pack"] },
  { pk: 13, IPN: "SNS-BME280", name: "BME280 Environmental Sensor", description: "Temp, humidity & pressure I2C/SPI", category_name: "Sensors", cost: 1.95, price: 3.20, in_stock: 12, minimum_stock: 15, units: "pcs", active: true, dependencies: ["AMS1117-3.3V LDO", "Resistor 10kΩ"], kits: ["Weather Station Kit"] },
  { pk: 14, IPN: "SNS-MPU6050", name: "MPU-6050 6-Axis IMU", description: "3-axis gyro + 3-axis accelerometer", category_name: "Sensors", cost: 1.25, price: 2.10, in_stock: 29, minimum_stock: 20, units: "pcs", active: true, dependencies: ["AMS1117-3.3V LDO"], kits: ["Robotics Core Kit"] },
  { pk: 15, IPN: "DISP-OLED-096", name: "0.96\" OLED Display 128x64", description: "SSD1306 I2C monochrome display", category_name: "Displays", cost: 2.30, price: 3.90, in_stock: 16, minimum_stock: 10, units: "pcs", active: true, dependencies: ["Resistor 10kΩ"], kits: ["Weather Station Kit", "IoT Starter Kit"] },
  { pk: 16, IPN: "SW-TACT-6X6", name: "Tactile Pushbutton 6x6mm", description: "SMD momentary tactile switch", category_name: "Electromechanical", cost: 0.05, price: 0.12, in_stock: 480, minimum_stock: 100, units: "pcs", active: true, dependencies: [], kits: ["IoT Starter Kit"] },
  { pk: 17, IPN: "HDR-254-1X40", name: "Pin Header 2.54mm 1x40", description: "Breakaway male straight header", category_name: "Connectors", cost: 0.14, price: 0.30, in_stock: 135, minimum_stock: 50, units: "pcs", active: true, dependencies: [], kits: ["IoT Starter Kit", "Robotics Core Kit"] },
  { pk: 18, IPN: "BAT-18650-30Q", name: "Li-Ion Cell 18650 3000mAh", description: "3.7V rechargeable cylindrical cell", category_name: "Power", cost: 3.40, price: 5.40, in_stock: 24, minimum_stock: 30, units: "pcs", active: true, dependencies: ["TP4056 Li-Ion Charger IC"], kits: ["Portable Sensor Pack"] },
  { pk: 19, IPN: "CHG-TP4056", name: "TP4056 Li-Ion Charger IC", description: "1A standalone linear charger SOP-8", category_name: "Power", cost: 0.22, price: 0.45, in_stock: 95, minimum_stock: 40, units: "pcs", active: true, dependencies: ["USB-C Receptacle 16-Pin"], kits: ["Portable Sensor Pack"] },
  { pk: 20, IPN: "ENC-AL-120", name: "Aluminum Enclosure 120x95mm", description: "Anodized extruded project case", category_name: "Enclosures", cost: 7.20, price: 11.50, in_stock: 0, minimum_stock: 10, units: "pcs", active: true, dependencies: ["M3 x 8mm Socket Cap Screw"], kits: ["Weather Station Kit"] },
  { pk: 21, IPN: "CBL-JST-XH4", name: "JST-XH 4-Pin Cable 200mm", description: "Pre-crimped wire harness", category_name: "Cables", cost: 0.32, price: 0.65, in_stock: 180, minimum_stock: 50, units: "pcs", active: true, dependencies: [], kits: ["Robotics Core Kit"] },
  { pk: 22, IPN: "FUS-PTC-500MA", name: "PTC Resettable Fuse 500mA", description: "1206 polyfuse 15V hold current", category_name: "Protection", cost: 0.08, price: 0.18, in_stock: 410, minimum_stock: 100, units: "pcs", active: true, dependencies: [], kits: ["Power Supply Pack"] },
  { pk: 23, IPN: "SCR-M3X8-SS", name: "M3 x 8mm Socket Cap Screw", description: "304 stainless steel fastener", category_name: "Hardware", cost: 0.03, price: 0.08, in_stock: 850, minimum_stock: 250, units: "pcs", active: true, dependencies: [], kits: ["Weather Station Kit", "Robotics Core Kit"] },
  { pk: 24, IPN: "STD-M3X10-BR", name: "M3 x 10mm Brass Standoff", description: "Hex male-female PCB spacer", category_name: "Hardware", cost: 0.10, price: 0.22, in_stock: 320, minimum_stock: 100, units: "pcs", active: true, dependencies: ["M3 x 8mm Socket Cap Screw"], kits: ["Robotics Core Kit"] },
];

const EXTRA_CATEGORIES = [
  "Passives", "Microcontrollers", "Power", "Connectors", "Optoelectronics",
  "Semiconductors", "Timing", "Sensors", "Displays", "Electromechanical",
  "Enclosures", "Cables", "Protection", "Hardware",
];
const EXTRA_KITS = [
  "IoT Starter Kit", "ESP32 Dev Pack", "Power Supply Pack",
  "Robotics Core Kit", "Weather Station Kit", "Portable Sensor Pack",
];
const EXTRA_DEPS = [
  "Resistor 10kΩ 1% 0603", "Capacitor 100nF 50V X7R", "AMS1117-3.3V LDO",
  "M3 x 8mm Socket Cap Screw", "USB-C Receptacle 16-Pin",
];

for (let i = 25; i <= 2026; i++) {
  const cat = EXTRA_CATEGORIES[i % EXTRA_CATEGORIES.length];
  const cost = Number((0.02 + ((i * 7) % 150) * 0.12).toFixed(2));
  const price = Number((cost * 1.65).toFixed(2));
  const minStock = 10 + (i % 5) * 15;
  const stock = i % 37 === 0 ? 0 : i % 11 === 0 ? Math.max(1, minStock - 5) : minStock + ((i * 13) % 400);

  sampleParts.push({
    pk: i,
    IPN: `${cat.slice(0, 3).toUpperCase()}-${String(i).padStart(4, "0")}`,
    name: `${cat} Component #${i}`,
    description: `Standard ${cat.toLowerCase()} part for industrial & prototyping assemblies`,
    category_name: cat,
    cost,
    price,
    in_stock: stock,
    minimum_stock: minStock,
    units: "pcs",
    active: true,
    dependencies: i % 4 === 0 ? [EXTRA_DEPS[i % EXTRA_DEPS.length]] : [],
    kits: i % 3 === 0 ? [EXTRA_KITS[i % EXTRA_KITS.length]] : [],
  });
}
