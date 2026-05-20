package handlers

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"Rack/internal/database"
	"Rack/internal/models"
)

func GetRackView(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("cabinet_id"), 10, 64)
	var cabinet models.Cabinet
	if err := database.DB.Preload("Room").First(&cabinet, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "机柜不存在"})
		return
	}
	var servers []models.Server
	database.DB.Where("cabinet_id = ?", id).Order("start_u asc").Find(&servers)
	serverMap := make(map[int]*models.Server)
	for i := range servers {
		for u := servers[i].StartU; u < servers[i].StartU+servers[i].HeightU; u++ {
			serverMap[u] = &servers[i]
		}
	}
	var slots []models.RackSlot
	for u := 1; u <= cabinet.TotalU; u++ {
		s := models.RackSlot{UPosition: u, Occupied: false}
		if sv, ok := serverMap[u]; ok {
			s.Server = sv
			s.Occupied = true
		}
		slots = append(slots, s)
	}
	if cabinet.UDirection == "bottom_to_top" {
		for i, j := 0, len(slots)-1; i < j; i, j = i+1, j-1 {
			slots[i], slots[j] = slots[j], slots[i]
		}
	}
	c.JSON(http.StatusOK, gin.H{
		"cabinet": cabinet,
		"slots":   slots,
	})
}
