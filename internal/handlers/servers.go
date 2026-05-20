package handlers

import (
	"fmt"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"Rack/internal/database"
	"Rack/internal/models"
)

func GetServers(c *gin.Context) {
	var servers []models.Server
	query := database.DB.Preload("Cabinet.Room").Order("start_u asc")
	if cabinetID := c.Query("cabinet_id"); cabinetID != "" {
		query.Where("cabinet_id = ?", cabinetID)
	}
	query.Find(&servers)
	c.JSON(http.StatusOK, servers)
}

func checkOverlap(cabinetID uint, startU, heightU int, excludeID *uint) error {
	endU := startU + heightU - 1
	var conflicts []models.Server
	q := database.DB.Where("cabinet_id = ? AND ? <= start_u + height_u - 1 AND ? >= start_u", cabinetID, startU, endU)
	if excludeID != nil {
		q = q.Where("id != ?", *excludeID)
	}
	q.Find(&conflicts)
	if len(conflicts) > 0 {
		return fmt.Errorf("U位 %d-%d 与服务器 %s (U位 %d-%d) 冲突", startU, endU, conflicts[0].Name, conflicts[0].StartU, conflicts[0].StartU+conflicts[0].HeightU-1)
	}
	return nil
}

func CreateServer(c *gin.Context) {
	var input models.Server
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	var cabinet models.Cabinet
	if err := database.DB.First(&cabinet, input.CabinetID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "机柜不存在"})
		return
	}
	if input.StartU < 1 || input.StartU+input.HeightU-1 > cabinet.TotalU {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("U位超出范围 (1-%d)", cabinet.TotalU)})
		return
	}
	if err := checkOverlap(input.CabinetID, input.StartU, input.HeightU, nil); err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		return
	}
	if err := database.DB.Create(&input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	database.DB.Preload("Cabinet.Room").First(&input, input.ID)
	c.JSON(http.StatusCreated, input)
}

func UpdateServer(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 64)
	var server models.Server
	if err := database.DB.First(&server, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "服务器不存在"})
		return
	}
	var input models.Server
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if input.CabinetID != server.CabinetID || input.StartU != server.StartU || input.HeightU != server.HeightU {
		var cabinet models.Cabinet
		if err := database.DB.First(&cabinet, input.CabinetID).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "机柜不存在"})
			return
		}
		if input.StartU < 1 || input.StartU+input.HeightU-1 > cabinet.TotalU {
			c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("U位超出范围 (1-%d)", cabinet.TotalU)})
			return
		}
		eid := uint(id)
		if err := checkOverlap(input.CabinetID, input.StartU, input.HeightU, &eid); err != nil {
			c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
			return
		}
	}
	if err := database.DB.Model(&server).Updates(map[string]interface{}{
		"cabinet_id": input.CabinetID,
		"name":       input.Name,
		"asset_sn":   input.AssetSN,
		"model":      input.Model,
		"purpose":    input.Purpose,
		"start_u":    input.StartU,
		"height_u":   input.HeightU,
		"status":     input.Status,
		"color":      input.Color,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	database.DB.Preload("Cabinet.Room").First(&server, id)
	c.JSON(http.StatusOK, server)
}

func DeleteServer(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 64)
	database.DB.Where("server_id = ?", id).Delete(&models.IPAddress{})
	database.DB.Delete(&models.Server{}, id)
	c.JSON(http.StatusOK, gin.H{"ok": true})
}

func MoveServer(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 64)
	var server models.Server
	if err := database.DB.First(&server, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "服务器不存在"})
		return
	}
	var input struct {
		CabinetID uint `json:"cabinet_id"`
		StartU    int  `json:"start_u"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	var cabinet models.Cabinet
	if err := database.DB.First(&cabinet, input.CabinetID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "目标机柜不存在"})
		return
	}
	if input.StartU < 1 || input.StartU+server.HeightU-1 > cabinet.TotalU {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("U位超出范围 (1-%d)", cabinet.TotalU)})
		return
	}
	eid := uint(id)
	if err := checkOverlap(input.CabinetID, input.StartU, server.HeightU, &eid); err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		return
	}
	database.DB.Model(&server).Updates(map[string]interface{}{
		"cabinet_id": input.CabinetID,
		"start_u":    input.StartU,
	})
	c.JSON(http.StatusOK, server)
}
