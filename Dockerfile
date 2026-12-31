FROM python:3.12-slim
WORKDIR /app
RUN groupadd -r controlgraph && useradd -r -g controlgraph -m controlgraph
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY controlgraph/ controlgraph/
COPY data/ data/
COPY web/ web/
RUN mkdir -p /app/var && chown -R controlgraph:controlgraph /app/var
USER controlgraph
EXPOSE 8000
CMD ["python","-m","uvicorn","controlgraph.api:app","--host","0.0.0.0","--port","8000"]
