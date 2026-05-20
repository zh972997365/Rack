package handlers

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"Rack/internal/database"
	"Rack/internal/models"
)

func GetCabinets(c *gin.Context) {
	var cabinets []models.Cabinet
	query := database.DB.Preload("Room").Order("cabinet_no asc")
	if roomID := c.Query("room_id"); roomID != "" {
		query.Where("room_id = ?", roomID)
	}
	query.Find(&cabinets)
	c.JSON(http.StatusOK, cabinets)
}

func CreateCabinet(c *gin.Context) {
	var input models.Cabinet
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := database.DB.Create(&input).Error; err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "该机房下机柜编号已存在"})
		return
	}
	database.DB.Preload("Room").First(&input, input.ID)
	c.JSON(http.StatusCreated, input)
}

func UpdateCabinet(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 64)
	var cabinet models.Cabinet
	if err := database.DB.First(&cabinet, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "机柜不存在"})
		return
	}
	var input models.Cabinet
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	updates := map[string]interface{}{
		"room_id":     input.RoomID,
		"cabinet_no":  input.CabinetNo,
		"total_u":     input.TotalU,
		"u_direction": input.UDirection,
	}
	if err := database.DB.Model(&cabinet).Updates(updates).Error; err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "更新失败"})
		return
	}
	database.DB.Preload("Room").First(&cabinet, id)
	c.JSON(http.StatusOK, cabinet)
}

func DeleteCabinet(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 64)
	var count int64
	database.DB.Model(&models.Server{}).Where("cabinet_id = ?", id).Count(&count)
	if count > 0 {
		c.JSON(http.StatusConflict, gin.H{"error": "该机柜下还有服务器，请先清空机柜"})
		return
	}
	database.DB.Delete(&models.Cabinet{}, id)
	c.JSON(http.StatusOK, gin.H{"ok": true})
}
