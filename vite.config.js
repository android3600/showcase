import { defineConfig } from 'vite';

export default defineConfig({
  // 저장소 이름과 무관하게 GitHub Pages 하위 경로에서 동작하도록 상대 경로를 쓴다
  base: './',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
