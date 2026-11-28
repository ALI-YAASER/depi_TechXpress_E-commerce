-- TechXpress Realistic Pricing Update + 50 New Diverse Products Seed Script
SET NOCOUNT ON;
BEGIN TRANSACTION;

-- 1. Ensure all Brands exist
DECLARE @NewBrands TABLE (Name NVARCHAR(150));
INSERT INTO @NewBrands (Name) VALUES
('Dell'), ('Apple'), ('Samsung'), ('Sony'), ('LG'), ('ASUS'),
('Keychron'), ('Logitech'), ('Anker'), ('Lenovo'), ('HP'),
('Acer'), ('MSI'), ('Google'), ('Xiaomi'), ('Bose'),
('Sennheiser'), ('Razer'), ('Corsair'), ('Nintendo'), ('Microsoft'),
('BenQ'), ('SanDisk');

INSERT INTO Brands (Name, IsActive)
SELECT nb.Name, 1
FROM @NewBrands nb
WHERE NOT EXISTS (SELECT 1 FROM Brands b WHERE b.Name = nb.Name);

-- Resolve Brand IDs
DECLARE @B_Dell INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Dell');
DECLARE @B_Apple INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Apple');
DECLARE @B_Samsung INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Samsung');
DECLARE @B_Sony INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Sony');
DECLARE @B_LG INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'LG');
DECLARE @B_ASUS INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'ASUS');
DECLARE @B_Keychron INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Keychron');
DECLARE @B_Logitech INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Logitech');
DECLARE @B_Anker INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Anker');
DECLARE @B_Lenovo INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Lenovo');
DECLARE @B_HP INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'HP');
DECLARE @B_Acer INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Acer');
DECLARE @B_MSI INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'MSI');
DECLARE @B_Google INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Google');
DECLARE @B_Xiaomi INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Xiaomi');
DECLARE @B_Bose INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Bose');
DECLARE @B_Sennheiser INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Sennheiser');
DECLARE @B_Razer INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Razer');
DECLARE @B_Corsair INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Corsair');
DECLARE @B_Nintendo INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Nintendo');
DECLARE @B_Microsoft INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'Microsoft');
DECLARE @B_BenQ INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'BenQ');
DECLARE @B_SanDisk INT = (SELECT TOP 1 Id FROM Brands WHERE Name = 'SanDisk');

-- Resolve Category IDs
DECLARE @C_Laptops INT = (SELECT TOP 1 Id FROM Categories WHERE Slug = 'laptops-and-computers');
DECLARE @C_Phones INT = (SELECT TOP 1 Id FROM Categories WHERE Slug = 'smartphones-and-tablets');
DECLARE @C_Audio INT = (SELECT TOP 1 Id FROM Categories WHERE Slug = 'audio-and-headphones');
DECLARE @C_Monitors INT = (SELECT TOP 1 Id FROM Categories WHERE Slug = 'monitors-and-displays');
DECLARE @C_Gaming INT = (SELECT TOP 1 Id FROM Categories WHERE Slug = 'gaming-and-consoles');
DECLARE @C_Acc INT = (SELECT TOP 1 Id FROM Categories WHERE Slug = 'accessories');

-- 2. Adjust Existing Products to Realistic Egypt Market Prices (EGP)
UPDATE Products SET Price = 98000.00, DiscountPrice = 89900.00, UpdatedAt = GETUTCDATE() WHERE Id = 1;
UPDATE Products SET Price = 165000.00, DiscountPrice = 154900.00, UpdatedAt = GETUTCDATE() WHERE Id = 2;
UPDATE Products SET Price = 58500.00, DiscountPrice = 53900.00, UpdatedAt = GETUTCDATE() WHERE Id = 3;
UPDATE Products SET Price = 74500.00, DiscountPrice = 69900.00, UpdatedAt = GETUTCDATE() WHERE Id = 4;
UPDATE Products SET Price = 17500.00, DiscountPrice = 15499.00, UpdatedAt = GETUTCDATE() WHERE Id = 5;
UPDATE Products SET Price = 74000.00, DiscountPrice = 67900.00, UpdatedAt = GETUTCDATE() WHERE Id = 6;
UPDATE Products SET Price = 43500.00, DiscountPrice = 39900.00, UpdatedAt = GETUTCDATE() WHERE Id = 7;
UPDATE Products SET Price = 134000.00, DiscountPrice = 124900.00, UpdatedAt = GETUTCDATE() WHERE Id = 8;
UPDATE Products SET Price = 10500.00, DiscountPrice = 9200.00, UpdatedAt = GETUTCDATE() WHERE Id = 10;
UPDATE Products SET Price = 5500.00, DiscountPrice = 4850.00, UpdatedAt = GETUTCDATE() WHERE Id = 11;
UPDATE Products SET Price = 5800.00, DiscountPrice = 4990.00, UpdatedAt = GETUTCDATE() WHERE Id = 12;

-- Replace test items 13 & 14 with realistic catalog products
IF EXISTS (SELECT 1 FROM Products WHERE Id = 13)
BEGIN
    UPDATE Products SET
        Name = 'Samsung Galaxy Z Fold6 5G (12GB RAM, 512GB, Silver Shadow)',
        Slug = 'samsung-galaxy-z-fold6-512gb',
        SKU = 'SAM-ZFOLD6-512',
        Description = 'Ultra-slim foldable flagship powered by Snapdragon 8 Gen 3 with Galaxy AI and Dual Dynamic AMOLED 2X.',
        Price = 82000.00, DiscountPrice = 76500.00, StockQuantity = 9,
        CategoryId = @C_Phones, BrandId = @B_Samsung, IsActive = 1, UpdatedAt = GETUTCDATE()
    WHERE Id = 13;
END

IF EXISTS (SELECT 1 FROM Products WHERE Id = 14)
BEGIN
    UPDATE Products SET
        Name = 'Anker 737 GaNPrime 120W 3-Port Fast Wall Charger',
        Slug = 'anker-737-ganprime-120w-charger',
        SKU = 'ANK-737-GAN120',
        Description = 'Compact 120W GaN charger capable of fast-charging two laptops and a smartphone simultaneously.',
        Price = 3900.00, DiscountPrice = 3450.00, StockQuantity = 35,
        CategoryId = @C_Acc, BrandId = @B_Anker, IsActive = 1, UpdatedAt = GETUTCDATE()
    WHERE Id = 14;
END

-- 3. Insert 50 Diverse New Products via Staging Table
DECLARE @SeedProducts TABLE (
    Name NVARCHAR(250),
    Slug NVARCHAR(280),
    SKU NVARCHAR(100),
    Description NVARCHAR(MAX),
    Price DECIMAL(18,2),
    DiscountPrice DECIMAL(18,2),
    StockQuantity INT,
    CategoryId INT,
    BrandId INT,
    ImageUrl NVARCHAR(1000),
    Spec1Name NVARCHAR(150), Spec1Val NVARCHAR(500),
    Spec2Name NVARCHAR(150), Spec2Val NVARCHAR(500),
    Spec3Name NVARCHAR(150), Spec3Val NVARCHAR(500)
);

INSERT INTO @SeedProducts VALUES
-- Laptops & Computers (12)
('Apple MacBook Air 15" M3 (16GB RAM, 512GB SSD, Midnight)', 'apple-macbook-air-15-m3-16gb-512gb', 'APL-MBA15-M3-512', 'Thin, fanless 15.3-inch Liquid Retina laptop with Apple M3 chip and up to 18 hours battery life.', 68000, 63500, 14, @C_Laptops, @B_Apple, 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Apple M3 (8-core CPU, 10-core GPU)', 'Memory (RAM)', '16 GB Unified Memory', 'Storage', '512 GB NVMe SSD'),
('Apple MacBook Air 13" M3 (8GB RAM, 256GB SSD, Starlight)', 'apple-macbook-air-13-m3-8gb-256gb', 'APL-MBA13-M3-256', 'Ultra-portable 13.6-inch MacBook Air ideal for students, writers, and everyday productivity.', 52000, 48900, 20, @C_Laptops, @B_Apple, 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Apple M3 (8-core CPU, 8-core GPU)', 'Memory (RAM)', '8 GB Unified Memory', 'Storage', '256 GB NVMe SSD'),
('Lenovo ThinkPad X1 Carbon Gen 12 (Core Ultra 7, 32GB, 1TB)', 'lenovo-thinkpad-x1-carbon-gen12', 'LEN-X1C-G12-1TB', 'Enterprise flagship ultrabook with carbon-fiber chassis, 2.8K OLED display, and legendary keyboard.', 88000, 82500, 8, @C_Laptops, @B_Lenovo, 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Intel Core Ultra 7 155H', 'Memory (RAM)', '32 GB LPDDR5x', 'Storage', '1 TB PCIe Gen4 SSD'),
('Lenovo Legion Pro 5i 16" (Core i7-14700HX, 16GB, 1TB, RTX 4060)', 'lenovo-legion-pro-5i-rtx4060', 'LEN-LEG5I-4060', 'High-refresh 165Hz WQXGA gaming and engineering powerhouse with ColdFront thermal architecture.', 72000, 66900, 11, @C_Laptops, @B_Lenovo, 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Intel Core i7-14700HX (20 cores)', 'Graphics (GPU)', 'NVIDIA GeForce RTX 4060 8GB', 'Memory (RAM)', '16 GB DDR5-5600'),
('Lenovo IdeaPad Slim 3 (Core i5-13420H, 16GB, 512GB SSD)', 'lenovo-ideapad-slim-3-i5-16gb', 'LEN-IPS3-I5-512', 'Reliable everyday laptop for university students, office work, and light coding.', 26500, 24499, 25, @C_Laptops, @B_Lenovo, 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Intel Core i5-13420H', 'Memory (RAM)', '16 GB DDR5', 'Storage', '512 GB NVMe SSD'),
('HP Spectre x360 14 OLED 2-in-1 (Core Ultra 7, 16GB, 1TB)', 'hp-spectre-x360-14-oled', 'HP-SPEC14-U7', 'Convertible 2-in-1 laptop with 2.8K 120Hz OLED touch screen and included HP MPP 2.0 Tilt Pen.', 76000, 71500, 7, @C_Laptops, @B_HP, 'https://images.unsplash.com/photo-1544731612-de7f96afe55f?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Intel Core Ultra 7 155H', 'Display', '14" 2.8K OLED Touch 120Hz', 'Storage', '1 TB PCIe Gen4 SSD'),
('HP Victus 16 Gaming (Ryzen 7 7840HS, 16GB, 512GB, RTX 4060)', 'hp-victus-16-ryzen7-rtx4060', 'HP-VIC16-4060', 'Great value 16.1-inch 144Hz gaming laptop for AAA titles and 3D rendering.', 54000, 49900, 12, @C_Laptops, @B_HP, 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=1000&auto=format&fit=crop&q=80', 'Processor', 'AMD Ryzen 7 7840HS', 'Graphics (GPU)', 'NVIDIA GeForce RTX 4060 8GB', 'Memory (RAM)', '16 GB DDR5'),
('HP Pavilion 15 (Core i5-1335U, 8GB, 512GB SSD)', 'hp-pavilion-15-i5-512gb', 'HP-PAV15-I5', 'Sleek 15.6-inch FHD IPS laptop with B&O audio for daily study and business tasks.', 24500, 22800, 22, @C_Laptops, @B_HP, 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Intel Core i5-1335U', 'Memory (RAM)', '8 GB DDR4', 'Storage', '512 GB NVMe SSD'),
('ASUS Vivobook 16 OLED (Core i5-13500H, 16GB, 512GB)', 'asus-vivobook-16-oled-i5', 'ASU-VIVO16-OLED', 'Vibrant 16-inch OLED creator-friendly laptop with 100% DCI-P3 color gamut.', 36000, 33500, 15, @C_Laptops, @B_ASUS, 'https://images.unsplash.com/photo-1531297484001-80022131f5a1?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Intel Core i5-13500H', 'Display', '16.0" FHD+ OLED 600 nits', 'Memory (RAM)', '16 GB DDR4'),
('Acer Nitro V 15 Gaming (Core i5-13420H, 16GB, 512GB, RTX 4050)', 'acer-nitro-v15-rtx4050', 'ACR-NV15-4050', 'Entry-level RTX 4050 gaming laptop with 144Hz IPS display and dual-fan cooling.', 41000, 37900, 18, @C_Laptops, @B_Acer, 'https://images.unsplash.com/photo-1593642702821-c8da6771f0c6?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Intel Core i5-13420H', 'Graphics (GPU)', 'NVIDIA GeForce RTX 4050 6GB', 'Display', '15.6" FHD IPS 144Hz'),
('MSI Katana 15 (Core i7-13620H, 16GB, 1TB, RTX 4070)', 'msi-katana-15-rtx4070', 'MSI-KAT15-4070', 'High-FPS 144Hz gaming machine powered by RTX 4070 8GB and Cooler Boost 5.', 68500, 63900, 9, @C_Laptops, @B_MSI, 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Intel Core i7-13620H', 'Graphics (GPU)', 'NVIDIA GeForce RTX 4070 8GB', 'Storage', '1 TB NVMe SSD'),
('Apple Mac mini M4 (16GB Unified Memory, 512GB SSD)', 'apple-mac-mini-m4-16gb-512gb', 'APL-MINI-M4-512', 'Ultra-compact desktop workstation with M4 silicon, Thunderbolt 4, and silent cooling.', 42000, 38900, 16, @C_Laptops, @B_Apple, 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Apple M4 (10-core CPU, 10-core GPU)', 'Memory (RAM)', '16 GB Unified Memory', 'Storage', '512 GB SSD'),

-- Smartphones & Tablets (11)
('Apple iPhone 16 Pro 256GB (Natural Titanium, 5G)', 'apple-iphone-16-pro-256gb', 'APL-IP16P-256', '6.3-inch Super Retina XDR 120Hz ProMotion display, A18 Pro chip, and Camera Control.', 64000, 59900, 18, @C_Phones, @B_Apple, 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Apple A18 Pro', 'Display', '6.3" OLED 120Hz ProMotion', 'Storage', '256 GB NVMe'),
('Apple iPhone 16 128GB (Ultramarine, 5G)', 'apple-iphone-16-128gb', 'APL-IP16-128', 'Powered by A18 chip with Action Button, 48MP Fusion camera, and Apple Intelligence.', 47500, 44500, 24, @C_Phones, @B_Apple, 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Apple A18', 'Display', '6.1" Super Retina XDR OLED', 'Storage', '128 GB'),
('Apple iPhone 15 128GB (Black, 5G)', 'apple-iphone-15-128gb', 'APL-IP15-128', 'Dynamic Island, 48MP main camera, USB-C connectivity, and A16 Bionic performance.', 39500, 36900, 20, @C_Phones, @B_Apple, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Apple A16 Bionic', 'Display', '6.1" OLED', 'Storage', '128 GB'),
('Samsung Galaxy S24+ 5G (12GB RAM, 256GB, Onyx Black)', 'samsung-galaxy-s24-plus-256gb', 'SAM-S24P-256', '6.7-inch QHD+ Dynamic AMOLED 2X 120Hz display with Galaxy AI and 4900mAh battery.', 46000, 42900, 15, @C_Phones, @B_Samsung, 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=1000&auto=format&fit=crop&q=80', 'Memory (RAM)', '12 GB LPDDR5X', 'Display', '6.7" QHD+ AMOLED 120Hz', 'Battery', '4900 mAh 45W'),
('Samsung Galaxy A55 5G (8GB RAM, 256GB, Awesome Navy)', 'samsung-galaxy-a55-5g-256gb', 'SAM-A55-256', 'Premium metal-frame mid-ranger with 120Hz Super AMOLED and 50MP OIS camera.', 19500, 17800, 32, @C_Phones, @B_Samsung, 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Exynos 1480 5G', 'Display', '6.6" FHD+ Super AMOLED 120Hz', 'Storage', '256 GB'),
('Samsung Galaxy A35 5G (8GB RAM, 128GB, Awesome Iceblue)', 'samsung-galaxy-a35-5g-128gb', 'SAM-A35-128', 'IP67 water-resistant 5G smartphone with Gorilla Glass Victus+ and 5000mAh battery.', 14800, 13500, 40, @C_Phones, @B_Samsung, 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=1000&auto=format&fit=crop&q=80', 'Memory (RAM)', '8 GB', 'Display', '6.6" Super AMOLED 120Hz', 'Battery', '5000 mAh'),
('Google Pixel 9 Pro 256GB (Obsidian, 5G)', 'google-pixel-9-pro-256gb', 'GOO-PIX9P-256', 'Pure Android flagship with Tensor G4, Gemini Nano on-device AI, and pro triple camera.', 54000, 49500, 10, @C_Phones, @B_Google, 'https://images.unsplash.com/photo-1598327105854-c8674faddf79?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Google Tensor G4', 'Memory (RAM)', '16 GB RAM', 'Storage', '256 GB UFS 3.1'),
('Xiaomi 14T Pro 5G (12GB RAM, 512GB, Leica Summilux)', 'xiaomi-14t-pro-512gb', 'XIA-14TP-512', 'Dimensity 9300+ flagship killer with 144Hz AMOLED, Leica optics, and 120W HyperCharge.', 33000, 29900, 19, @C_Phones, @B_Xiaomi, 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=1000&auto=format&fit=crop&q=80', 'Processor', 'MediaTek Dimensity 9300+', 'Battery', '5000 mAh (120W HyperCharge)', 'Storage', '512 GB'),
('Xiaomi Redmi Note 13 Pro+ 5G (12GB RAM, 512GB)', 'xiaomi-redmi-note-13-pro-plus-512gb', 'XIA-RN13PP-512', '200MP OIS camera, curved 1.5K 120Hz AMOLED, IP68 protection, and 120W fast charging.', 18900, 17200, 28, @C_Phones, @B_Xiaomi, 'https://images.unsplash.com/photo-1574944985070-8f3ebc6b79d2?w=1000&auto=format&fit=crop&q=80', 'Display', '6.67" 1.5K Curved AMOLED 120Hz', 'Memory (RAM)', '12 GB', 'Storage', '512 GB'),
('Apple iPad Pro 13" M4 OLED (256GB, Wi-Fi, Space Black)', 'apple-ipad-pro-13-m4-256gb', 'APL-IPADP13-M4', 'Ultra-thin 5.1mm Tandem OLED tablet powered by Apple M4 chip for illustrators and video pros.', 69000, 64500, 9, @C_Phones, @B_Apple, 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Apple M4', 'Display', '13" Ultra Retina XDR Tandem OLED', 'Storage', '256 GB'),
('Samsung Galaxy Tab S9 FE (8GB RAM, 128GB, S Pen Included)', 'samsung-galaxy-tab-s9-fe-128gb', 'SAM-TABS9FE-128', 'IP68 water-resistant tablet with included S Pen for note-taking, study, and sketching.', 21500, 19800, 20, @C_Phones, @B_Samsung, 'https://images.unsplash.com/photo-1561154464-82e9adf32764?w=1000&auto=format&fit=crop&q=80', 'Display', '10.9" 90Hz IPS LCD', 'Memory (RAM)', '8 GB', 'Battery', '8000 mAh'),

-- Audio & Headphones (7)
('Apple AirPods Pro 2 (USB-C, MagSafe Charging Case)', 'apple-airpods-pro-2-usbc', 'APL-APP2-USBC', 'H2 chip active noise cancellation, Adaptive Audio, and Precision Finding.', 13500, 11900, 30, @C_Audio, @B_Apple, 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=1000&auto=format&fit=crop&q=80', 'Chip', 'Apple H2', 'Battery', 'Up to 30 Hours with Case', 'Connectivity', 'Bluetooth 5.3 + USB-C'),
('Apple AirPods Max (USB-C, Midnight)', 'apple-airpods-max-usbc', 'APL-APM-USBC', 'Over-ear high-fidelity spatial audio headphones with anodized aluminum cups.', 29500, 27400, 10, @C_Audio, @B_Apple, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1000&auto=format&fit=crop&q=80', 'Driver', '40mm Apple Custom Dynamic', 'Battery', '20 Hours ANC On', 'Connectivity', 'USB-C Lossless & Bluetooth'),
('Bose QuietComfort Ultra Wireless ANC Headphones', 'bose-quietcomfort-ultra-anc', 'BOS-QCU-BLK', 'World-class noise cancellation with Bose Immersive Audio and plush ear cushions.', 21000, 18900, 14, @C_Audio, @B_Bose, 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=1000&auto=format&fit=crop&q=80', 'ANC', 'CustomTune Active Noise Cancelling', 'Battery', '24 Hours', 'Weight', '250g'),
('Sennheiser Momentum 4 Wireless Headphones', 'sennheiser-momentum-4-wireless', 'SEN-MOM4-BLK', 'Audiophile-grade 42mm transducers with an unmatched 60-hour battery life.', 17800, 15900, 12, @C_Audio, @B_Sennheiser, 'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=1000&auto=format&fit=crop&q=80', 'Driver', '42mm Audiophile Transducer', 'Battery', '60 Hours with ANC', 'Codec', 'aptX Adaptive'),
('Samsung Galaxy Buds3 Pro (Hi-Fi 24-bit, ANC)', 'samsung-galaxy-buds3-pro', 'SAM-BUDS3P-SLV', 'Blade-design earbuds with dual amplifier, 24-bit Hi-Fi audio, and Galaxy AI interpreter.', 9800, 8750, 25, @C_Audio, @B_Samsung, 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=1000&auto=format&fit=crop&q=80', 'Audio', '24-bit / 96kHz Hi-Fi Dual Amp', 'Battery', '30 Hours with Case', 'Rating', 'IP57 Water Resistant'),
('Sony WF-1000XM5 True Wireless ANC Earbuds', 'sony-wf-1000xm5-earbuds', 'SON-WF1000XM5', 'Compact flagship earbuds with Dynamic Driver X and industry-leading noise isolation.', 13200, 11600, 18, @C_Audio, @B_Sony, 'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?w=1000&auto=format&fit=crop&q=80', 'Processor', 'Sony V2 + QN2e', 'Codec', 'LDAC Hi-Res Wireless', 'Battery', '24 Hours Total'),
('Anker Soundcore Space One Wireless ANC Headphones', 'anker-soundcore-space-one', 'ANK-SPACE1-BLK', 'Budget-friendly ANC headphones reducing voice noise by up to 98% with LDAC support.', 4600, 3990, 45, @C_Audio, @B_Anker, 'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=1000&auto=format&fit=crop&q=80', 'Driver', '40mm Dynamic', 'Battery', '40 Hours ANC / 55 Hours Normal', 'Codec', 'LDAC + Bluetooth 5.3'),

-- Monitors & Displays (6)
('Samsung Odyssey OLED G9 49" Dual QHD Curved (240Hz)', 'samsung-odyssey-oled-g9-49', 'SAM-ODYS-G9-49', '32:9 super-ultrawide curved OLED monitor with 0.03ms response time and 240Hz refresh rate.', 78000, 71900, 5, @C_Monitors, @B_Samsung, 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=1000&auto=format&fit=crop&q=80', 'Display', '49" Dual QHD (5120x1440) OLED', 'Refresh Rate', '240Hz / 0.03ms GTG', 'Aspect Ratio', '32:9 Super Ultrawide'),
('Dell UltraSharp U2723QE 27" 4K IPS Black USB-C Hub', 'dell-ultrasharp-u2723qe-27-4k', 'DEL-U2723QE', '2000:1 contrast IPS Black 4K monitor with 90W USB-C Power Delivery and RJ45 Ethernet.', 34500, 31900, 12, @C_Monitors, @B_Dell, 'https://images.unsplash.com/photo-1586210579191-33b45e38fa2c?w=1000&auto=format&fit=crop&q=80', 'Display', '27" 4K UHD (3840x2160) IPS Black', 'Color', '98% DCI-P3, 100% sRGB', 'Connectivity', '90W USB-C Hub + KVM'),
('LG UltraFine 27" 4K UHD Ergo IPS Display', 'lg-ultrafine-27-4k-ergo', 'LG-27UN880-ERGO', 'Ergonomic C-clamp 4K IPS display designed for coders, designers, and clean desk setups.', 26000, 23800, 14, @C_Monitors, @B_LG, 'https://images.unsplash.com/photo-1547119957-637f8679db1e?w=1000&auto=format&fit=crop&q=80', 'Display', '27" 4K UHD IPS (99% sRGB)', 'Stand', 'Ergo Articulating C-Clamp', 'Power Delivery', '60W USB-C'),
('ASUS TUF Gaming VG27AQ 27" QHD 165Hz IPS', 'asus-tuf-vg27aq-27-qhd', 'ASU-VG27AQ', 'Fast 1ms ELMB Sync QHD gaming monitor with G-SYNC compatibility and HDR10.', 16500, 14900, 22, @C_Monitors, @B_ASUS, 'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?w=1000&auto=format&fit=crop&q=80', 'Display', '27" QHD (2560x1440) IPS', 'Refresh Rate', '165Hz / 1ms MPRT', 'Sync', 'G-SYNC Compatible'),
('BenQ PD2705U 27" 4K Designer Monitor (99% sRGB, USB-C)', 'benq-pd2705u-27-4k-designer', 'BNQ-PD2705U', 'Pantone Validated 4K monitor with Hotkey Puck G2, KVM switch, and 65W USB-C.', 28500, 25900, 10, @C_Monitors, @B_BenQ, 'https://images.unsplash.com/photo-1527443154391-507e9dc6c5cc?w=1000&auto=format&fit=crop&q=80', 'Display', '27" 4K UHD IPS (Delta E <= 3)', 'Color', '99% sRGB & Rec.709', 'Connectivity', '65W USB-C + KVM'),
('Samsung ViewFinity S6 34" Ultrawide WQHD 100Hz', 'samsung-viewfinity-s6-34-wqhd', 'SAM-S65UC-34', '1000R curved 34-inch ultrawide productivity monitor with 90W USB-C and built-in speakers.', 24000, 21900, 11, @C_Monitors, @B_Samsung, 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1000&auto=format&fit=crop&q=80', 'Display', '34" WQHD (3440x1440) 1000R', 'Refresh Rate', '100Hz', 'Power Delivery', '90W USB-C + LAN'),

-- Gaming & Consoles (6)
('Sony PlayStation 5 Slim 1TB Disc Edition', 'sony-ps5-slim-1tb-disc', 'SON-PS5S-1TB', 'Sleek PlayStation 5 Slim console with 1TB ultra-high-speed SSD and DualSense controller.', 29500, 27500, 20, @C_Gaming, @B_Sony, 'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=1000&auto=format&fit=crop&q=80', 'Storage', '1 TB Custom NVMe SSD', 'Output', 'Up to 4K 120Hz HDR', 'Drive', '4K UHD Blu-ray Disc'),
('Microsoft Xbox Series X 1TB Console', 'microsoft-xbox-series-x-1tb', 'MIC-XBSX-1TB', '12 teraflops of raw RDNA 2 graphics power for true 4K gaming and Game Pass.', 28000, 25900, 16, @C_Gaming, @B_Microsoft, 'https://images.unsplash.com/photo-1621259182978-fbf93132d53d?w=1000&auto=format&fit=crop&q=80', 'GPU', '12 TFLOPS AMD RDNA 2', 'Storage', '1 TB Custom NVMe SSD', 'Output', '4K 120FPS'),
('Microsoft Xbox Series S 512GB Digital Console', 'microsoft-xbox-series-s-512gb', 'MIC-XBSS-512', 'Compact next-gen digital console ideal for 1440p 120fps gaming and Game Pass.', 17500, 15900, 25, @C_Gaming, @B_Microsoft, 'https://images.unsplash.com/photo-1605901309584-818e25960a8f?w=1000&auto=format&fit=crop&q=80', 'Storage', '512 GB NVMe SSD', 'Output', '1440p up to 120FPS', 'Type', 'All-Digital'),
('Nintendo Switch OLED Model 64GB (White)', 'nintendo-switch-oled-64gb', 'NIN-SWOLED-WHT', '7-inch vibrant OLED screen, wide adjustable stand, and wired LAN dock.', 18500, 16900, 18, @C_Gaming, @B_Nintendo, 'https://images.unsplash.com/photo-1578303512597-81e6cc155b3e?w=1000&auto=format&fit=crop&q=80', 'Display', '7.0" OLED Touch Screen', 'Storage', '64 GB Internal', 'Battery', '4.5 - 9 Hours'),
('ASUS ROG Ally X 1TB Handheld Gaming PC (Ryzen Z1 Extreme)', 'asus-rog-ally-x-1tb', 'ASU-ALLYX-1TB', 'Windows 11 handheld gaming powerhouse with 24GB LPDDR5X RAM and 80Wh battery.', 45000, 41900, 8, @C_Gaming, @B_ASUS, 'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=1000&auto=format&fit=crop&q=80', 'Processor', 'AMD Ryzen Z1 Extreme', 'Memory (RAM)', '24 GB LPDDR5X', 'Battery', '80 Whr'),
('Sony DualSense Edge Wireless Pro Controller', 'sony-dualsense-edge-pro', 'SON-DSEDGE-WHT', 'Customizable pro PS5 controller with swappable stick modules and back paddles.', 10900, 9600, 15, @C_Gaming, @B_Sony, 'https://images.unsplash.com/photo-1592840496694-26d035b52b48?w=1000&auto=format&fit=crop&q=80', 'Compatibility', 'PS5 & PC', 'Features', 'Remappable Paddles & Hair Triggers', 'Case', 'Hard Carrying Case Included'),

-- Accessories & Peripherals (8)
('Logitech G Pro X Superlight 2 Wireless Gaming Mouse', 'logitech-g-pro-x-superlight-2', 'LOG-GPXS2-BLK', '60g ultra-lightweight esports mouse with HERO 2 32K sensor and Lightforce switches.', 7900, 7100, 22, @C_Acc, @B_Logitech, 'https://images.unsplash.com/photo-1527814050087-3793815479db?w=1000&auto=format&fit=crop&q=80', 'Sensor', 'HERO 2 (32,000 DPI)', 'Weight', '60g Ultra-light', 'Battery', '95 Hours'),
('Razer BlackWidow V4 Pro Mechanical Gaming Keyboard', 'razer-blackwidow-v4-pro', 'RAZ-BWV4P-GRN', 'Full-size RGB mechanical keyboard with Command Dial, 8 macro keys, and plush wrist rest.', 11200, 9950, 12, @C_Acc, @B_Razer, 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=1000&auto=format&fit=crop&q=80', 'Switches', 'Razer Mechanical Green/Yellow', 'Lighting', 'Per-key Razer Chroma RGB', 'Polling Rate', '8000Hz HyperPolling'),
('Keychron K2 Pro QMK/VIA Wireless Mechanical Keyboard', 'keychron-k2-pro-qmk-via', 'KEY-K2PRO-BRN', 'Compact 75% wireless mechanical keyboard with PBT keycaps and Mac/Windows support.', 6200, 5490, 25, @C_Acc, @B_Keychron, 'https://images.unsplash.com/photo-1595225476474-87563907a212?w=1000&auto=format&fit=crop&q=80', 'Layout', '75% Compact (84 Keys)', 'Firmware', 'QMK / VIA Programmable', 'Connectivity', 'Bluetooth 5.1 + USB-C'),
('Logitech MX Keys S Wireless Illuminated Keyboard', 'logitech-mx-keys-s-graphite', 'LOG-MXKEYSS', 'Low-profile smart-illuminated productivity keyboard with multi-device Flow.', 6400, 5750, 20, @C_Acc, @B_Logitech, 'https://images.unsplash.com/photo-1541140532154-b024d705b90a?w=1000&auto=format&fit=crop&q=80', 'Compatibility', 'Windows, macOS, Linux, iPadOS', 'Connectivity', 'Logi Bolt + Bluetooth (3 Devices)', 'Battery', 'USB-C Rechargeable'),
('Corsair K70 RGB Pro Mechanical Gaming Keyboard', 'corsair-k70-rgb-pro', 'COR-K70PRO-MX', 'Tournament-grade aluminum mechanical keyboard with Cherry MX switches and AXON 8000Hz.', 8500, 7600, 14, @C_Acc, @B_Corsair, 'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=1000&auto=format&fit=crop&q=80', 'Switches', 'Cherry MX Red', 'Frame', 'Brushed Aluminum', 'Keycaps', 'PBT Double-Shot'),
('SanDisk Extreme Pro 2TB Portable NVMe SSD (2000MB/s)', 'sandisk-extreme-pro-2tb-ssd', 'SND-EXTP-2TB', 'Rugged IP65 water-resistant external NVMe SSD reaching 2000MB/s read/write speeds.', 11500, 10200, 18, @C_Acc, @B_SanDisk, 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=1000&auto=format&fit=crop&q=80', 'Capacity', '2 TB NVMe', 'Speed', 'Up to 2000 MB/s USB 3.2 Gen 2x2', 'Durability', 'IP65 Water & Dust Resistant'),
('Anker 747 GaNPrime 150W 4-Port USB-C Charger', 'anker-747-ganprime-150w', 'ANK-747-150W', '150W 4-port GaN charger with ActiveShield 2.0 temperature monitoring.', 4500, 3950, 30, @C_Acc, @B_Anker, 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=1000&auto=format&fit=crop&q=80', 'Output', '150W Max Total (3x USB-C, 1x USB-A)', 'Technology', 'GaNPrime + ActiveShield 2.0', 'Compatibility', 'MacBook, XPS, iPhone, Galaxy'),
('Apple Magic Keyboard for iPad Pro 13" M4 (Black)', 'apple-magic-keyboard-ipad-pro-13-m4', 'APL-MK-IPADP13', 'Floating cantilever aluminum keyboard with function row and large haptic glass trackpad.', 16500, 14900, 12, @C_Acc, @B_Apple, 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=1000&auto=format&fit=crop&q=80', 'Compatibility', 'iPad Pro 13-inch (M4)', 'Trackpad', 'Haptic Glass Trackpad', 'Material', 'Aluminum Palm Rest');

-- Insert Products if Slug doesn't exist
INSERT INTO Products (Name, Slug, SKU, Description, Price, DiscountPrice, StockQuantity, CategoryId, BrandId, IsActive, CreatedAt)
SELECT
    sp.Name, sp.Slug, sp.SKU, sp.Description,
    sp.Price, sp.DiscountPrice, sp.StockQuantity,
    sp.CategoryId, sp.BrandId, 1, GETUTCDATE()
FROM @SeedProducts sp
WHERE NOT EXISTS (SELECT 1 FROM Products p WHERE p.Slug = sp.Slug);

-- Insert Primary Images for newly inserted products
INSERT INTO ProductImages (ProductId, ImageUrl, IsPrimary, SortOrder)
SELECT p.Id, sp.ImageUrl, 1, 0
FROM @SeedProducts sp
INNER JOIN Products p ON p.Slug = sp.Slug
WHERE NOT EXISTS (SELECT 1 FROM ProductImages pi WHERE pi.ProductId = p.Id);

-- Insert Specifications (3 per product)
INSERT INTO ProductSpecifications (ProductId, Name, Value)
SELECT p.Id, sp.Spec1Name, sp.Spec1Val
FROM @SeedProducts sp
INNER JOIN Products p ON p.Slug = sp.Slug
WHERE NOT EXISTS (SELECT 1 FROM ProductSpecifications ps WHERE ps.ProductId = p.Id AND ps.Name = sp.Spec1Name);

INSERT INTO ProductSpecifications (ProductId, Name, Value)
SELECT p.Id, sp.Spec2Name, sp.Spec2Val
FROM @SeedProducts sp
INNER JOIN Products p ON p.Slug = sp.Slug
WHERE NOT EXISTS (SELECT 1 FROM ProductSpecifications ps WHERE ps.ProductId = p.Id AND ps.Name = sp.Spec2Name);

INSERT INTO ProductSpecifications (ProductId, Name, Value)
SELECT p.Id, sp.Spec3Name, sp.Spec3Val
FROM @SeedProducts sp
INNER JOIN Products p ON p.Slug = sp.Slug
WHERE NOT EXISTS (SELECT 1 FROM ProductSpecifications ps WHERE ps.ProductId = p.Id AND ps.Name = sp.Spec3Name);

COMMIT TRANSACTION;
SELECT COUNT(*) AS TotalActiveProducts FROM Products WHERE IsActive = 1;
