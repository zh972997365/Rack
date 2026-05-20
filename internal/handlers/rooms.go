package handlers

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"Rack/internal/database"
	"Rack/internal/models"
)

func GetRooms(c *gin.Context) {
	var rooms []models.Room
	database.DB.Order("name asc").Find(&rooms)
	c.JSON(http.StatusOK, rooms)
}

func CreateRoom(c *gin.Context) {
	var room models.Room
	if err := c.ShouldBindJSON(&room); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := database.DB.Create(&room).Error; err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "机房名称已存在"})
		return
	}
	c.JSON(http.StatusCreated, room)
}

func UpdateRoom(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 64)
	var room models.Room
	if err := database.DB.First(&room, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "机房不存在"})
		return
	}
	var input models.Room
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := database.DB.Model(&room).Update("name", input.Name).Error; err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "机房名称已存在"})
		return
	}
	c.JSON(http.StatusOK, room)
}

func DeleteRoom(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 64)
	var count int64
	database.DB.Model(&models.Cabinet{}).Where("room_id = ?", id).Count(&count)
	if count > 0 {
		c.JSON(http.StatusConflict, gin.H{"error": "该机房下还有机柜，请先删除机柜"})
		return
	}
	database.DB.Delete(&models.Room{}, id)
	c.JSON(http.StatusOK, gin.H{"ok": true})
}
