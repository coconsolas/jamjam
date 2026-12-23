// 브라우저의 importmap과 같은 경로를 node에서도 쓴다
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => next(s.startsWith('three/addons/') ? new URL('../vendor/addons/' + s.slice(13), import.meta.url).href : s === 'three' ? new URL('../vendor/three.module.js', import.meta.url).href : s, c) });
