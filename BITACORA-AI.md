# BITACORA-AI

Registro del proceso de desarrollo asistido por IA para el proyecto **Consola Inventario** (`consola-inventario`).

---

## 1. Prompts used to define business rules

- *"each article needs to have the following: an ID, Name and Description, Category, Price, Stock, Disponibility, Dependencies and Relationship with kits or packages"*
- *"identify if these are already present, and if something is missing, add it to the project: Identify items with inventory levels below the minimum; Detect items that are out of stock; Calculate the cost of individual items; Calculate the cumulative cost of kits or packages; Identify missing dependencies; Detect circular dependencies; Show which other items may be affected when an input is missing."*
- *"make the display of 20 items be the default, and add a spinner to simulate the loading of items and their content (to slow down the process a little bit)."*

---

## 2. Instructions used to generate data

- *"please go to this site: https://docs.inventree.org/en/latest/api/#inventree-api , extract the API and only leave it ready for consumption."*
- *"from the API, add all missing items so it doesn't show only 24 of them, but keep the main view to have a cap of 20 items in display. the search engine won't have a cap."*
- *"would you believe it possible to add +2000 items for offline compatibility?"*
- *"add two more so there's 2026 of them instead of 2024."*

Con base en estas instrucciones, se definió un catálogo base de 24 artículos reales de electrónica/hardware en `src/lib/inventree.ts` y un generador determinista (`for (let i = 25; i <= 2026; i++)`) que completa **2,026 artículos** con `pk`, `IPN`, `name`, `description`, `category_name`, `cost`, `price`, `in_stock`, `minimum_stock`, `units`, `dependencies` y `kits`.

---

## 3. Prompts for implementing features

- *"create an astro project with tailwindCSS integrated, folder project is called 'consola-inventario'"*
- *"ok now make use of the api and integrate it in `consola-inventario/src/pages/index.astro` showing at least 20 different items, also building a basic but simple attactive website for it to live in."*
- *"now update the search engine to be able to show 20 or more items (you need to add the rest of items inside the API), allow the user to search by name or id, filter by category, disponibility. order by name, cost, price and quantity. actually the display of items is fine, but there should be a switch or trigger that changes the display of the items to independent cards."*
- *"forgot to mention that you should add a button to 'show all' items."*
- *"identify if these are already present in the project, but if something is missing, please add it: General inventory metrics; Visual alerts for critical situations; Technical information table; Alternative view using cards; Identification of relationships and dependencies; Design adaptable to different resolutions; Handling of long names and descriptions; Empty fields and incomplete records."*

---

## 4. Errors detected in the AI's responses

1. **Dependencia inicial de API en vivo sin fallback suficiente**: Inicialmente `index.astro` dependía de `fallbackParts` locales con solo 24 elementos y `limit: 24` en la llamada a la API.
2. **Desfase inicial en el contador de elementos visibles**: `<strong id="visible-count">{parts.length}</strong>` mostraba `2026` en el HTML inicial antes de que el script aplicara el límite de 20 elementos.
3. **Condición de carrera en el selector de vista durante el spinner**: El `setTimeout` de `650ms` forzaba `setViewMode("table")`, sobrescribiendo la selección si el usuario hacía clic en **Cards** mientras cargaba.
4. **Límite de 20 elementos aplicado sobre filtros activos**: Los filtros de **Categoría** y **Disponibilidad** seguían limitados a 20 resultados a menos que se usara la barra de búsqueda o el botón **Show All**.
5. **Estado vacío poco claro**: Cuando no había coincidencias, solo se mostraba un texto pequeño en la barra de herramientas dejando la cabecera de la tabla vacía.

---

## 5. Corrections made

- Se trasladó y amplió el catálogo offline (`sampleParts`) a `src/lib/inventree.ts` con **2,026 artículos** y se actualizó `listParts({ limit: 1000 })`.
- Se inicializó `#visible-count` con `Math.min(20, parts.length)` para evitar saltos visuales.
- Se agregaron las variables de estado `currentView` e `isLoaded` para respetar la vista seleccionada por el usuario al finalizar el spinner de carga.
- Se levantó el límite de 20 elementos cuando cualquier filtro (`categoryFilter`, `disponibilityFilter`), búsqueda (`searchInput`) o `showAll` está activo.
- Se agregó `#empty-state-box` con un botón **Clear Filters** (`#btn-clear-filters`) y se ocultó la tabla/tarjetas cuando hay 0 resultados.
- Se añadieron utilidades `line-clamp-1`, `line-clamp-2`, `break-words`, `title` tooltips y detección de registros incompletos (`Incomplete`).

---

## 6. Justification for the technical decisions made

- **Astro + Tailwind CSS v4 (`@tailwindcss/vite`)**: Permite renderizado estático/SSR rápido con cero JavaScript innecesario por defecto y un diseño responsivo limpio mediante utilidades CSS.
- **Cliente tipado en `src/lib/inventree.ts` con fallback offline**: Garantiza compatibilidad tanto con una instancia real de InvenTree (`PUBLIC_INVENTREE_URL` + `INVENTREE_TOKEN`) como en entornos sin conexión mediante `sampleParts` (2,026 ítems).
- **Módulo separado `src/lib/inventory-analysis.ts`**: Desacopla la lógica de negocio (cálculo de costos acumulados de kits, detección de dependencias faltantes, detección de ciclos mediante DFS y análisis de impacto) de la capa de presentación en `index.astro`.
- **Generación determinista de datos offline**: Evita inflar el código fuente con miles de líneas estáticas manteniendo datos consistentes, reproducibles y con casos de prueba reales (stock bajo, sin stock, dependencias y kits).
