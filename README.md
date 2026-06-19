# demo
HyperSnips для быстрой разработки (инструкция)

Этот файл — краткая инструкция по настройке и использованию расширения HyperSnips в VS Code. Помогает мгновенно вставлять заготовки кода по коротким словам.

Установка

В VS Code: Ctrl+Shift+X → найти HyperSnips (автор dlemstra) → установить.

Перезагрузить VS Code.

Создание сниппета

Нажать Ctrl+Shift+P → HyperSnips: Open Snippets Directory.

В открывшейся папке создать файл (расширение .hsnips):

 all.hsnips – для всех языков.

 html.hsnips, javascript.hsnips, css.hsnips – для конкретных языков.
В файле написать сниппет в формате: snippet trigger "Описание" флаги текст для вставки $1 - место курсора после вставки endsnippet
