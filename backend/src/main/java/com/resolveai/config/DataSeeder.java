package com.resolveai.config;

import com.resolveai.model.*;
import com.resolveai.repository.TicketRepository;
import com.resolveai.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@Profile("demo")
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final TicketRepository ticketRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(UserRepository userRepository, TicketRepository ticketRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.ticketRepository = ticketRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;
        }

        String defaultHash = passwordEncoder.encode("password123");
        User admin = userRepository.save(new User("Aarav Mehta", "admin@resolveai.io", defaultHash, Role.ADMIN));
        User agent = userRepository.save(new User("Priya Sharma", "agent@resolveai.io", defaultHash, Role.AGENT));
        User customer = userRepository.save(new User("Rohan Verma", "user@resolveai.io", defaultHash, Role.USER));

        Ticket t1 = new Ticket();
        t1.setTitle("VPN keeps disconnecting every 5 minutes on Windows 11");
        t1.setDescription("Every time I connect to the corporate WireGuard VPN, it drops after 5 minutes with a DNS timeout error. I have a client demo in 30 minutes.");
        t1.setPriority(TicketPriority.CRITICAL);
        t1.setCategory(TicketCategory.NETWORK);
        t1.setStatus(TicketStatus.OPEN);
        t1.setCreatedBy(customer);
        t1.setAssignedTo(agent);

        Ticket t2 = new Ticket();
        t2.setTitle("SSO login throws 403 Forbidden after password reset");
        t2.setDescription("I reset my Okta password this morning and now whenever I try to access the staging dashboard I get a 403 Forbidden error.");
        t2.setPriority(TicketPriority.HIGH);
        t2.setCategory(TicketCategory.ACCESS);
        t2.setStatus(TicketStatus.IN_PROGRESS);
        t2.setCreatedBy(customer);
        t2.setAssignedTo(agent);

        Ticket t3 = new Ticket();
        t3.setTitle("Invoice PDF export shows duplicate tax line item");
        t3.setDescription("When exporting monthly GST invoices for March, the CGST 9% row appears twice in the summary table.");
        t3.setPriority(TicketPriority.MEDIUM);
        t3.setCategory(TicketCategory.BILLING);
        t3.setStatus(TicketStatus.OPEN);
        t3.setCreatedBy(customer);

        Ticket t4 = new Ticket();
        t4.setTitle("Production API latency spike on /api/v2/reports");
        t4.setDescription("P95 response time jumped from 180ms to 2.4s after the morning deployment. Database CPU is at 88%.");
        t4.setPriority(TicketPriority.HIGH);
        t4.setCategory(TicketCategory.INFRASTRUCTURE);
        t4.setStatus(TicketStatus.OPEN);
        t4.setCreatedBy(admin);
        t4.setAssignedTo(agent);

        Ticket t5 = new Ticket();
        t5.setTitle("Dark mode toggle resets after page refresh");
        t5.setDescription("Minor UI bug: switching theme preference works in the session but resets when reloading the browser.");
        t5.setPriority(TicketPriority.LOW);
        t5.setCategory(TicketCategory.BUG);
        t5.setStatus(TicketStatus.RESOLVED);
        t5.setCreatedBy(customer);
        t5.setAssignedTo(agent);

        ticketRepository.saveAll(List.of(t1, t2, t3, t4, t5));
    }
}
