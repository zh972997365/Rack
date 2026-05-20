package handlers

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"Rack/internal/database"
	"Rack/internal/models"
)

func GetIPs(c *gin.Context) {
	var ips []models.IPAddress
	query := database.DB.Order("address asc")
	if serverID := c.Query("server_id"); serverID != "" {
		query.Where("server_id = ?", serverID)
	}
	query.Find(&ips)
	c.JSON(http.StatusOK, ips)
}

func CreateIP(c *gin.Context) {
	var input models.IPAddress
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	var count int64
	database.DB.Model(&models.IPAddress{}).Where("address = ?", input.Address).Count(&count)
	if count > 0 {
		c.JSON(http.StatusConflict, gin.H{"error": "IP地址已分配给其他服务器"})
		return
	}
	if err := database.DB.Create(&input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, input)
}

func UpdateIP(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 64)
	var ip models.IPAddress
	if err := database.DB.First(&ip, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "IP地址不存在"})
		return
	}
	var input models.IPAddress
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if input.Address != ip.Address {
		var count int64
		database.DB.Model(&models.IPAddress{}).Where("address = ? AND id != ?", input.Address, id).Count(&count)
		if count > 0 {
			c.JSON(http.StatusConflict, gin.H{"error": "IP地址已分配给其他服务器"})
			return
		}
	}
	if err := database.DB.Model(&ip).Updates(map[string]interface{}{
		"server_id": input.ServerID,
		"address":   input.Address,
		"mask":      input.Mask,
		"nic_name":  input.NICName,
		"purpose":   input.Purpose,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, ip)
}

func DeleteIP(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 64)
	database.DB.Delete(&models.IPAddress{}, id)
	c.JSON(http.StatusOK, gin.H{"ok": true})
}
