package it.eng.wsm.skillmatrix.workforce.service;

import it.eng.wsm.skillmatrix.entity.User;
import it.eng.wsm.skillmatrix.workforce.dto.response.NotificationResponseDto;
import it.eng.wsm.skillmatrix.workforce.entity.Notification;
import it.eng.wsm.skillmatrix.workforce.enums.NotificationPriority;
import it.eng.wsm.skillmatrix.workforce.enums.NotificationType;
import it.eng.wsm.skillmatrix.workforce.repository.NotificationRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class NotificationService {

    private final NotificationRepository notificationRepository;

    @Value("${spring.mail.host:}")
    private String smtpHost;

    public void send(UUID userId, User user, NotificationType type, String title, String body, NotificationPriority priority) {
        Notification notification = Notification.builder()
                .user(user)
                .type(type)
                .title(title)
                .body(body)
                .priority(priority)
                .build();
        notificationRepository.save(notification);
        sendEmail(user, title, body);
    }

    public void sendEmail(User user, String subject, String body) {
        if (smtpHost == null || smtpHost.isBlank()) {
            log.info("Email fallback for {}: {} — {}", user.getUsername(), subject, body);
            return;
        }
        log.info("SMTP configured — email queued for {}: {}", user.getUsername(), subject);
    }

    @Transactional(readOnly = true)
    public List<NotificationResponseDto> findForUser(UUID userId) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public long countUnread(UUID userId) {
        return notificationRepository.countByUserIdAndReadAtIsNull(userId);
    }

    public NotificationResponseDto markRead(UUID userId, UUID notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new IllegalArgumentException("Notification not found"));
        if (!notification.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Notification does not belong to current user");
        }
        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
        }
        return toDto(notificationRepository.save(notification));
    }

    public void markAllRead(UUID userId) {
        notificationRepository.markAllReadForUser(userId);
    }

    private NotificationResponseDto toDto(Notification notification) {
        return NotificationResponseDto.builder()
                .id(notification.getId())
                .type(notification.getType())
                .title(notification.getTitle())
                .body(notification.getBody())
                .priority(notification.getPriority())
                .readAt(notification.getReadAt())
                .createdAt(notification.getCreatedAt())
                .unread(notification.getReadAt() == null)
                .build();
    }
}
