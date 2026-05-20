package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm/clause"

	"Rack/internal/database"
	"Rack/internal/models"
)

func Search(c *gin.Context) {
	q := c.Query("q")
	if q == "" {
		c.JSON(http.StatusOK, gin.H{"servers": []models.Server{}, "ips": []models.IPAddress{}})
		return
	}
	like := "%" + q + "%"
	var servers []models.Server
	database.DB.Preload("Cabinet.Room").Where("name LIKE ? OR asset_sn LIKE ? OR model LIKE ? OR purpose LIKE ?",
		like, like, like, like).Find(&servers)
	var ips []models.IPAddress
	database.DB.Preload(clause.Associations).Where("address LIKE ?", like).Find(&ips)
	c.JSON(http.StatusOK, gin.H{"servers": servers, "ips": ips})
}
