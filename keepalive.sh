#!/bin/bash
# Keepalive script - pings app every 5 minutes to prevent sleep

while true; do
  curl -s http://localhost:3000 > /dev/null
  curl -s http://localhost:8001/api/health > /dev/null
  sleep 300  # 5 minutes
done
