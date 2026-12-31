"""Launch the real ControlGraph application on localhost only."""
import uvicorn

if __name__=="__main__":
    uvicorn.run("controlgraph.api:app",host="127.0.0.1",port=8000)
