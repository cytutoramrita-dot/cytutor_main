FROM chandan22076/old_system-base

USER root

COPY start-old-system.sh /usr/local/sbin/start-old-system.sh

RUN sed -i 's/\r$//' /usr/local/sbin/start-old-system.sh && chmod 755 /usr/local/sbin/start-old-system.sh

CMD ["/usr/local/sbin/start-old-system.sh"]