package models

import "time"

type Room struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	Name      string    `gorm:"unique;not null;size:100" json:"name"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type Cabinet struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	RoomID     uint      `gorm:"not null;index" json:"room_id"`
	CabinetNo  string    `gorm:"not null;size:50" json:"cabinet_no"`
	TotalU     int       `gorm:"not null;default:42" json:"total_u"`
	UDirection string    `gorm:"not null;default:'bottom_to_top';size:20" json:"u_direction"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
	Room       Room      `gorm:"foreignKey:RoomID" json:"room,omitempty"`
}

type Server struct {
	ID        uint        `gorm:"primaryKey" json:"id"`
	CabinetID uint        `gorm:"not null;index" json:"cabinet_id"`
	Name      string      `gorm:"not null;size:100" json:"name"`
	AssetSN   string      `gorm:"size:100" json:"asset_sn"`
	Model     string      `gorm:"size:100" json:"model"`
	Purpose   string      `gorm:"size:100" json:"purpose"`
	StartU    int         `gorm:"not null" json:"start_u"`
	HeightU   int         `gorm:"not null;default:1" json:"height_u"`
	Status    string      `gorm:"default:'在 用';size:20" json:"status"`
	Color     string      `gorm:"default:'#6366f1';size:20" json:"color"`
	CreatedAt time.Time   `json:"created_at"`
	UpdatedAt time.Time   `json:"updated_at"`
	Cabinet   Cabinet     `gorm:"foreignKey:CabinetID" json:"cabinet,omitempty"`
	IPs       []IPAddress `gorm:"foreignKey:ServerID" json:"ips,omitempty"`
}

type IPAddress struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	ServerID  uint      `gorm:"not null;index" json:"server_id"`
	Address   string    `gorm:"not null;size:45;unique" json:"address"`
	Mask      string    `gorm:"size:20" json:"mask"`
	NICName   string    `gorm:"size:50" json:"nic_name"`
	Purpose   string    `gorm:"size:50" json:"purpose"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type RackSlot struct {
	UPosition int     `json:"u_position"`
	Server    *Server `json:"server,omitempty"`
	Occupied  bool    `json:"occupied"`
}
