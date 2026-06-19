-- Создание базы данных (выполнить отдельно)
-- CREATE DATABASE banketam_net;

-- Таблица пользователей
CREATE TABLE IF NOT EXISTS users (
    id          SERIAL PRIMARY KEY,
    login       VARCHAR(50)  NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,
    full_name   VARCHAR(150) NOT NULL,
    phone       VARCHAR(25)  NOT NULL,
    email       VARCHAR(100) NOT NULL,
    role        VARCHAR(10)  NOT NULL DEFAULT 'user'
                CHECK (role IN ('user', 'admin')),
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Таблица помещений
CREATE TABLE IF NOT EXISTS venues (
    id               SERIAL PRIMARY KEY,
    name             VARCHAR(100) NOT NULL,
    description      TEXT,
    capacity         INT,
    price_per_hour   NUMERIC(10,2)
);

-- Таблица заявок
CREATE TABLE IF NOT EXISTS bookings (
    id              SERIAL PRIMARY KEY,
    user_id         INT NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    venue_id        INT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    banquet_date    DATE        NOT NULL,
    banquet_time    TIME        NOT NULL,
    payment_method  VARCHAR(20) NOT NULL
                    CHECK (payment_method IN ('cash','card','transfer')),
    status          VARCHAR(20) NOT NULL DEFAULT 'new'
                    CHECK (status IN ('new','appointed','completed')),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Триггер обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bookings_updated_at
BEFORE UPDATE ON bookings
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Таблица отзывов
CREATE TABLE IF NOT EXISTS reviews (
    id          SERIAL PRIMARY KEY,
    booking_id  INT UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    user_id     INT NOT NULL        REFERENCES users(id)    ON DELETE CASCADE,
    rating      INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT NOT NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Помещения по умолчанию
INSERT INTO venues (name, description, capacity, price_per_hour) VALUES
  ('Зал',             'Вместительный банкетный зал для торжеств', 150, 5000),
  ('Ресторан',        'Уютный ресторан с изысканной кухней',       80,  7000),
  ('Летняя веранда',  'Открытая веранда с видом на сад',           60,  4000),
  ('Закрытая веранда','Закрытая веранда с панорамными окнами',      50,  4500)
ON CONFLICT DO NOTHING;

-- Администратор (пароль: Demo20)
INSERT INTO users (login, password, full_name, phone, email, role)
VALUES (
  'Admin26',
  '$2b$10$PLACEHOLDER_WILL_BE_REPLACED',
  'Администратор Системы',
  '+7(000)000-00-00',
  'admin@banketam.net',
  'admin'
) ON CONFLICT (login) DO NOTHING;

-- Индексы
CREATE INDEX IF NOT EXISTS idx_bookings_user    ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status  ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_date    ON bookings(banquet_date);
CREATE INDEX IF NOT EXISTS idx_reviews_booking  ON reviews(booking_id);