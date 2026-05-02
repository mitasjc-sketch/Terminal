import sys
import json
from PySide6.QtWidgets import (
    QApplication, QMainWindow, QWidget, QVBoxLayout, QHBoxLayout, 
    QSplitter, QTableWidget, QTableWidgetItem, QLabel, QPushButton,
    QFrame, QHeaderView, QStatusBar
)
from PySide6.QtCore import Qt, QTimer
from PySide6.QtGui import QFont, QColor, QPalette

class CryptoTerminal(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("Crypto Intelligence Terminal")
        self.resize(1200, 800)
        self.setStyleSheet("""
            QMainWindow { background-color: #0A0A0A; color: #E0E0E0; }
            QWidget { background-color: #0A0A0A; color: #E0E0E0; }
            QTableWidget { background-color: #0D0D0D; border: none; gridline-color: #1F1F1F; }
            QHeaderView::section { background-color: #0D0D0D; padding: 4px; border: 1px solid #1F1F1F; font-size: 10px; text-transform: uppercase; }
            QSplitter::handle { background-color: #1F1F1F; }
        """)
        
        self.init_ui()
        
    def init_ui(self):
        main_widget = QWidget()
        layout = QVBoxLayout(main_widget)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)
        
        # 1. Top Panel
        self.top_panel = QFrame()
        self.top_panel.setFixedHeight(50)
        self.top_panel.setStyleSheet("border-bottom: 1px solid #1F1F1F; background-color: #0D0D0D;")
        top_layout = QHBoxLayout(self.top_panel)
        top_layout.addWidget(QLabel("BTC: BULLISH"))
        top_layout.addWidget(QLabel("ETH: BULLISH"))
        top_layout.addWidget(QLabel("ALTSEASON: 45%"))
        top_layout.addStretch()
        layout.addWidget(self.top_panel)
        
        # 2. Splitter (Table + Details)
        self.splitter = QSplitter(Qt.Horizontal)
        
        # Left Panel (Table)
        self.coin_table = QTableWidget(10, 6)
        self.coin_table.setHorizontalHeaderLabels(["⭐", "Asset", "Price", "24h%", "Score", "Trend"])
        self.coin_table.horizontalHeader().setSectionResizeMode(QHeaderView.Stretch)
        self.splitter.addWidget(self.coin_table)
        
        # Right Panel (Details)
        self.details_panel = QFrame()
        self.details_panel.setMinimumWidth(400)
        details_layout = QVBoxLayout(self.details_panel)
        details_layout.addWidget(QLabel("<h2>Bitcoin (BTC)</h2>"))
        details_layout.addWidget(QLabel("Price: $65,432.10"))
        details_layout.addWidget(QLabel("Score: 85"))
        details_layout.addStretch()
        self.splitter.addWidget(self.details_panel)
        
        layout.addWidget(self.splitter)
        
        # 3. Status Bar
        self.setStatusBar(QStatusBar())
        self.statusBar().showMessage("TradingView: Connected | Binance: Connected | DB: OK")
        
        self.setCentralWidget(main_widget)

if __name__ == "__main__":
    app = QApplication(sys.argv)
    window = CryptoTerminal()
    window.show()
    sys.exit(app.exec())
