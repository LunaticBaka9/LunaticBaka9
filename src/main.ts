/**
 * 模块用途：
 *   Vite + Vue 3 单页应用客户端挂载入口（main.ts）。
 *   负责导入全局 Win98 / 多主题 CSS 样式并将根组件 `App.vue` 挂载至 `#app`。
 *
 * 使用方法：
 *   由根目录 `index.html` 的 `<script type="module" src="/src/main.ts">` 引入执行。
 */

import { createApp } from 'vue';
import App from './App.vue';
import './styles/retro.css';

createApp(App).mount('#app');
