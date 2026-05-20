package server

import (
	"github.com/gin-gonic/gin"

	"Rack/internal/handlers"
	"Rack/internal/middleware"
)

func RegisterRoutes(r *gin.Engine) {
	r.Use(middleware.CORSMiddleware())

	api := r.Group("/api")
	{
		api.GET("/rooms", handlers.GetRooms)
		api.POST("/rooms", handlers.CreateRoom)
		api.PUT("/rooms/:id", handlers.UpdateRoom)
		api.DELETE("/rooms/:id", handlers.DeleteRoom)

		api.GET("/cabinets", handlers.GetCabinets)
		api.POST("/cabinets", handlers.CreateCabinet)
		api.PUT("/cabinets/:id", handlers.UpdateCabinet)
		api.DELETE("/cabinets/:id", handlers.DeleteCabinet)

		api.GET("/servers", handlers.GetServers)
		api.POST("/servers", handlers.CreateServer)
		api.PUT("/servers/:id", handlers.UpdateServer)
		api.DELETE("/servers/:id", handlers.DeleteServer)
		api.PUT("/servers/:id/move", handlers.MoveServer)

		api.GET("/ip-addresses", handlers.GetIPs)
		api.POST("/ip-addresses", handlers.CreateIP)
		api.PUT("/ip-addresses/:id", handlers.UpdateIP)
		api.DELETE("/ip-addresses/:id", handlers.DeleteIP)

		api.GET("/search", handlers.Search)
		api.GET("/rack/:cabinet_id", handlers.GetRackView)
	}
}
