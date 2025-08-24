@echo off
echo ========================================
echo    Book Exchange Platform Startup
echo ========================================
echo.
echo Starting backend server...
echo Backend will be available at: http://localhost:8080
echo Frontend will be available at: http://localhost:3000 (or file:// path)
echo.
echo Press Ctrl+C to stop the backend server
echo.
cd java_backend
mvn spring-boot:run