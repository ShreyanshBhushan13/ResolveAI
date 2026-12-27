package com.resolveai.repository;

import com.resolveai.model.Ticket;
import com.resolveai.model.TicketPriority;
import com.resolveai.model.TicketStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import java.util.List;

public interface TicketRepository extends JpaRepository<Ticket, Long>, JpaSpecificationExecutor<Ticket> {
    List<Ticket> findByCreatedByIdOrderByUpdatedAtDesc(Long userId);
    List<Ticket> findByAssignedToId(Long userId);
    List<Ticket> findAllByOrderByUpdatedAtDesc();
    long countByStatus(TicketStatus status);
    long countByPriority(TicketPriority priority);
}
