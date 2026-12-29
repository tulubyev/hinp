# HInP · Human Internet Protocol

[English](https://hinp.org/) · [Русский](https://hinp.org/ru/) · [Homo Sapience](https://homosapience.org/)

На сайте можно проверить, как поручение, согласие и отзыв меняют решение о действии агента. [Демонстрация](https://hinp.org/#demo) · [White Paper EN](public_html/HInP-White-Paper-EN-0.1.pdf) · [White Paper RU](public_html/HInP-White-Paper-RU-0.1.pdf).

[Федерация центров доверия](https://htf.network/) описывает полномочия центров и порядок обжалования. [Общая карта сайтов](docs/HInP-HTF-Site-Map-RU.pdf) сохранена как исторический документ.

Сайт статический. Примеры работают в браузере с вымышленными данными. Удостоверения не выдаются, подписи не проверяются. Английская и русская страницы используют общие стили, шрифты и JavaScript внутри этого проекта.

## Локальная проверка

Из корня репозитория запустите команды с Python 3. Для проверки синтаксиса JS нужен Node.js.

```sh
python3 tools/check_site.py
python3 tools/package_site.py
python3 -m http.server 8080 --bind 127.0.0.1 --directory public_html
```

Откройте [английскую страницу](http://127.0.0.1:8080/) и [русскую страницу](http://127.0.0.1:8080/ru/). Переход на htf.network ведёт на публичный сайт в том же языке. При добавлении публичных файлов обновите список FILES в скрипте упаковки. Для обычного хостинга распакуйте `dist/hinp.org.zip` в корень домена.

## Docker Compose

Один сервис `hinp`, Caddy на внутреннем порту 8080. Нужны внешняя сеть `traefik-public`, точка входа `websecure` и резолвер `letsencrypt`. Проверьте конфигурацию и соберите образ заранее.

```sh
docker compose -p hinp config --quiet
docker compose -p hinp build hinp
```

При первом переносе согласуйте остановку прежнего маршрута для hinp.org. Два маршрута одного домена одновременно не запускайте. Для самостоятельного запуска после переноса используйте следующие команды.

```sh
docker compose -p hinp up -d --no-build --wait hinp
curl -fsS https://hinp.org/ | grep -F '<html lang="en">'
curl -fsS https://hinp.org/ru/ | grep -F '<html lang="ru">'
```

При обновлении проверьте переходы между сайтами и сохранение выбранного раздела при смене языка. Для возврата к предыдущей версии пересоберите этот сервис из проверенного коммита.
