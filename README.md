# Campus Bus Management System - Backend

## Prerequisites
- Node.js installed
- MongoDB installed and running (or use MongoDB Atlas)

## Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure Environment Variables:
   - Check `.env` file.
   - Default MongoDB URI: `mongodb://localhost:27017/campus-bus-db`
   - Default Port: `5000`

## Running the Server
- **Development Mode** (with nodemon):
  ```bash
  npm run dev
  ```
- **Production Mode**:
  ```bash
  npm start
  ```

## API Endpoints

### Authentication
- `POST /api/auth/login`: Login (Demo credentials: admin/admin123)

### Buses
- `GET /api/buses`: List all buses
- `POST /api/buses`: Add a bus (Admin)
- `DELETE /api/buses/:id`: Delete a bus (Admin)

### Bookings
- `GET /api/bookings`: List all bookings
- `POST /api/bookings`: Create a booking
- `DELETE /api/bookings/:id`: Cancel a booking
