# Самостоятельная рабочая папка

Текущая рабочая копия после перемещения 26.10.2026 находится в `C:\work\app\reading_step_by_step\reading-app-design`. Старые версии и исходный ZIP изображений сюда не включены. После перемещения зависимости переустановлены из lockfile: абсолютные ссылки прежней `node_modules` указывали на старую папку. Версии зависимостей не изменялись.

- `docs/CONTENT-PLAN.md` — единый документ учебной программы.
- `content/`, `lib/`, `features/`, `components/` — материалы и код.
- `public/` — готовые изображения и модель распознавания для сайта.
- `materials/bukvar-part1.pdf` — локальная копия букваря для разработки программы. Не публикуется.
- `node_modules/` — собственные зависимости v4. Внутренние ссылки ведут только внутрь этой папки.
- `.local/node/bin/node.exe` — локальный Node.js для Windows.
- `.local/publish-auth/` — закрытые данные публикации. Не публикуются и не предназначены для передачи другим людям.
- `package.json`, `pnpm-lock.yaml` — состав и точные версии зависимостей для переустановки.

## Запуск из корня проекта

```powershell
powershell -ExecutionPolicy Bypass -File tools/project.ps1 dev
powershell -ExecutionPolicy Bypass -File tools/project.ps1 check
powershell -ExecutionPolicy Bypass -File tools/project.ps1 build
```

`dev` открывает локальный сервер на http://127.0.0.1:3024 (если порт занят, Vite сообщает другой). `check` проверяет типы, тесты и сборку сайта. `build` собирает dist-pages.

После проверок команда `powershell -ExecutionPolicy Bypass -File tools/project.ps1 publish` публикует текущий коммит в `new-design`. Нужны чистая рабочая копия и доступ к GitHub через Git по HTTPS. [Порядок публикации](GITHUB-PAGES.md).

Прогресс ребёнка хранится в браузере, а не в папке проекта. Копирование проекта не переносит его.

При переносе папки на другой путь внутренние junction-ссылки зависимостей надо пересоздать из `.local/dependency-links.json` либо переустановить зависимости по lock-файлу. Не копировать связанные старые проекты: они больше не нужны для запуска v4.
