import { useState, useEffect } from 'react'
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import './App.css'

interface InventoryItem {
  id: string
  name: string
  category: string
  quantity: number
  unit: string
  location: string
  purchaseDate: string
  expiryDate: string
  price: number
  notes: string
  image?: string
}

interface InventoryDB extends DBSchema {
  items: {
    key: string
    value: InventoryItem
    indexes: { 'by-category': string; 'by-location': string }
  }
}

const categories = [
  { value: 'electronics', label: '电子产品', icon: '💻' },
  { value: 'furniture', label: '家具', icon: '🪑' },
  { value: 'clothing', label: '服装', icon: '👕' },
  { value: 'food', label: '食品', icon: '🍎' },
  { value: 'books', label: '书籍', icon: '📚' },
  { value: 'tools', label: '工具', icon: '🔧' },
  { value: 'decor', label: '装饰品', icon: '🖼️' },
  { value: 'other', label: '其他', icon: '📦' },
]

const units = ['个', '件', '套', '本', '瓶', '盒', '包', '双', '把', '台']

const locations = ['客厅', '卧室', '厨房', '书房', '储物间', '车库', '阳台', '其他']

function App() {
  const [db, setDb] = useState<IDBPDatabase<InventoryDB> | null>(null)
  const [items, setItems] = useState<InventoryItem[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterLocation, setFilterLocation] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null)

  // Form state
  const [formData, setFormData] = useState<Partial<InventoryItem>>({
    name: '',
    category: 'other',
    quantity: 1,
    unit: '个',
    location: '其他',
    purchaseDate: new Date().toISOString().split('T')[0],
    expiryDate: '',
    price: 0,
    notes: '',
  })

  useEffect(() => {
    initDB()
  }, [])

  useEffect(() => {
    if (db) {
      loadItems()
    }
  }, [db])

  const initDB = async () => {
    const database = await openDB<InventoryDB>('inventory-db', 1, {
      upgrade(db) {
        const store = db.createObjectStore('items', { keyPath: 'id' })
        store.createIndex('by-category', 'category')
        store.createIndex('by-location', 'location')
      },
    })
    setDb(database)
  }

  const loadItems = async () => {
    if (!db) return
    const allItems = await db.getAll('items')
    setItems(allItems)
  }

  const addItem = async () => {
    if (!db || !formData.name) return

    const newItem: InventoryItem = {
      id: Date.now().toString(),
      name: formData.name || '',
      category: formData.category || 'other',
      quantity: formData.quantity || 1,
      unit: formData.unit || '个',
      location: formData.location || '其他',
      purchaseDate: formData.purchaseDate || '',
      expiryDate: formData.expiryDate || '',
      price: formData.price || 0,
      notes: formData.notes || '',
    }

    await db.add('items', newItem)
    await loadItems()
    resetForm()
    setShowAddForm(false)
  }

  const updateItem = async () => {
    if (!db || !editingItem) return

    const updatedItem: InventoryItem = {
      ...editingItem,
      ...formData,
    } as InventoryItem

    await db.put('items', updatedItem)
    await loadItems()
    resetForm()
    setEditingItem(null)
    setShowAddForm(false)
  }

  const deleteItem = async (id: string) => {
    if (!db) return
    await db.delete('items', id)
    await loadItems()
  }

  const resetForm = () => {
    setFormData({
      name: '',
      category: 'other',
      quantity: 1,
      unit: '个',
      location: '其他',
      purchaseDate: new Date().toISOString().split('T')[0],
      expiryDate: '',
      price: 0,
      notes: '',
    })
  }

  const startEdit = (item: InventoryItem) => {
    setEditingItem(item)
    setFormData({
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      unit: item.unit,
      location: item.location,
      purchaseDate: item.purchaseDate,
      expiryDate: item.expiryDate,
      price: item.price,
      notes: item.notes,
    })
    setShowAddForm(true)
  }

  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.notes.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = !filterCategory || item.category === filterCategory
    const matchesLocation = !filterLocation || item.location === filterLocation
    return matchesSearch && matchesCategory && matchesLocation
  })

  const getCategoryLabel = (value: string) => {
    return categories.find(c => c.value === value)?.label || '其他'
  }

  const getCategoryIcon = (value: string) => {
    return categories.find(c => c.value === value)?.icon || '📦'
  }

  const getTotalValue = () => {
    return items.reduce((sum, item) => sum + (item.price * item.quantity), 0)
  }

  const getExpiringItems = () => {
    const today = new Date()
    const thirtyDaysLater = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000)
    return items.filter(item => {
      if (!item.expiryDate) return false
      const expiry = new Date(item.expiryDate)
      return expiry <= thirtyDaysLater && expiry >= today
    })
  }

  const getExpiredItems = () => {
    const today = new Date()
    return items.filter(item => {
      if (!item.expiryDate) return false
      const expiry = new Date(item.expiryDate)
      return expiry < today
    })
  }

  const getItemsByCategory = () => {
    const counts: { [key: string]: number } = {}
    items.forEach(item => {
      counts[item.category] = (counts[item.category] || 0) + item.quantity
    })
    return counts
  }

  const categoryStats = getItemsByCategory()

  return (
    <div className="app">
      <header className="header">
        <h1>家庭物品清单</h1>
        <p>管理您的家庭物品，追踪库存和价值</p>
      </header>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{items.length}</div>
          <div className="stat-label">物品总数</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">¥{getTotalValue().toFixed(0)}</div>
          <div className="stat-label">总价值</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{getExpiringItems().length}</div>
          <div className="stat-label">即将过期</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{getExpiredItems().length}</div>
          <div className="stat-label">已过期</div>
        </div>
      </div>

      <div className="category-stats">
        {categories.map(cat => {
          const count = categoryStats[cat.value] || 0
          if (count === 0) return null
          return (
            <div key={cat.value} className="category-stat">
              <span className="category-icon">{cat.icon}</span>
              <span className="category-name">{cat.label}</span>
              <span className="category-count">{count}</span>
            </div>
          )
        })}
      </div>

      <div className="controls-section">
        <div className="search-filters">
          <input
            type="text"
            placeholder="搜索物品..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="filter-select"
          >
            <option value="">所有分类</option>
            {categories.map(cat => (
              <option key={cat.value} value={cat.value}>
                {cat.icon} {cat.label}
              </option>
            ))}
          </select>
          <select
            value={filterLocation}
            onChange={(e) => setFilterLocation(e.target.value)}
            className="filter-select"
          >
            <option value="">所有位置</option>
            {locations.map(loc => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
        </div>
        <button
          className="btn-primary"
          onClick={() => {
            setEditingItem(null)
            resetForm()
            setShowAddForm(true)
          }}
        >
          添加物品
        </button>
      </div>

      {showAddForm && (
        <div className="modal-overlay" onClick={() => setShowAddForm(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>{editingItem ? '编辑物品' : '添加物品'}</h2>
            <div className="form-grid">
              <div className="form-group">
                <label>物品名称 *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="输入物品名称"
                />
              </div>
              <div className="form-group">
                <label>分类</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                >
                  {categories.map(cat => (
                    <option key={cat.value} value={cat.value}>
                      {cat.icon} {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>数量</label>
                <input
                  type="number"
                  min="0"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label>单位</label>
                <select
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                >
                  {units.map(unit => (
                    <option key={unit} value={unit}>{unit}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>位置</label>
                <select
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                >
                  {locations.map(loc => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>单价 (¥)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label>购买日期</label>
                <input
                  type="date"
                  value={formData.purchaseDate}
                  onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>过期日期</label>
                <input
                  type="date"
                  value={formData.expiryDate}
                  onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group full-width">
              <label>备注</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="添加备注信息..."
                rows={3}
              />
            </div>
            <div className="form-actions">
              <button
                className="btn-secondary"
                onClick={() => setShowAddForm(false)}
              >
                取消
              </button>
              <button
                className="btn-primary"
                onClick={editingItem ? updateItem : addItem}
              >
                {editingItem ? '保存修改' : '添加物品'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="items-section">
        {filteredItems.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📦</div>
            <p>还没有添加任何物品</p>
            <p className="empty-hint">点击"添加物品"按钮开始管理您的家庭物品</p>
          </div>
        ) : (
          <div className="items-grid">
            {filteredItems.map(item => {
              const isExpiring = getExpiringItems().includes(item)
              const isExpired = getExpiredItems().includes(item)

              return (
                <div
                  key={item.id}
                  className={`item-card ${isExpired ? 'expired' : ''} ${isExpiring ? 'expiring' : ''}`}
                >
                  <div className="item-header">
                    <div className="item-category">
                      <span className="category-icon">{getCategoryIcon(item.category)}</span>
                      <span>{getCategoryLabel(item.category)}</span>
                    </div>
                    <div className="item-actions">
                      <button
                        className="btn-icon"
                        onClick={() => startEdit(item)}
                      >
                        编辑
                      </button>
                      <button
                        className="btn-icon delete"
                        onClick={() => deleteItem(item.id)}
                      >
                        删除
                      </button>
                    </div>
                  </div>
                  <div className="item-name">{item.name}</div>
                  <div className="item-details">
                    <div className="detail-row">
                      <span className="detail-label">数量:</span>
                      <span className="detail-value">{item.quantity} {item.unit}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">位置:</span>
                      <span className="detail-value">{item.location}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">价格:</span>
                      <span className="detail-value">¥{item.price.toFixed(2)}</span>
                    </div>
                    {item.purchaseDate && (
                      <div className="detail-row">
                        <span className="detail-label">购买:</span>
                        <span className="detail-value">{item.purchaseDate}</span>
                      </div>
                    )}
                    {item.expiryDate && (
                      <div className="detail-row">
                        <span className="detail-label">过期:</span>
                        <span className={`detail-value ${isExpired ? 'expired-text' : isExpiring ? 'expiring-text' : ''}`}>
                          {item.expiryDate}
                          {isExpired && ' (已过期)'}
                          {isExpiring && ' (即将过期)'}
                        </span>
                      </div>
                    )}
                  </div>
                  {item.notes && (
                    <div className="item-notes">{item.notes}</div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default App
