package database

import (
	"github.com/glebarez/sqlite"
	"gorm.io/gorm"

	"Rack/internal/models"
)

var DB *gorm.DB

func InitDB() {
	var err error
	DB, err = gorm.Open(sqlite.Open("rack.db"), &gorm.Config{})
	if err != nil {
		panic("数据库连接失败: " + err.Error())
	}
	sqlDB, _ := DB.DB()
	sqlDB.SetMaxOpenConns(1)
	DB.AutoMigrate(&models.Room{}, &models.Cabinet{}, &models.Server{}, &models.IPAddress{})
}
