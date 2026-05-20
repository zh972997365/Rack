package main

import (
	"embed"
	"io/fs"
	"net/http"

	"github.com/gin-gonic/gin"

	"Rack/internal/database"
	"Rack/internal/server"
)

//go:embed static/*
var staticFiles embed.FS

func main() {
	database.InitDB()

	r := gin.Default()
	server.RegisterRoutes(r)

	subFS, _ := fs.Sub(staticFiles, "static")
	r.StaticFS("/static", http.FS(subFS))
	r.GET("/", func(c *gin.Context) {
		c.Redirect(http.StatusFound, "/static/index.html")
	})

	r.Run(":8080")
}
