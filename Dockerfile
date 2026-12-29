FROM python:3.13-alpine AS bundle
WORKDIR /src
COPY README.md ./
COPY tools/*.py tools/
COPY docs/ docs/
COPY public_html/ public_html/
COPY brand/ brand/
RUN python3 tools/package_site.py && python3 -m zipfile -e dist/hinp.org.zip /out

FROM caddy:2-alpine
COPY --from=bundle /out/ /srv/
USER 10001:10001
EXPOSE 8080
CMD ["caddy", "file-server", "--root", "/srv", "--listen", ":8080"]
